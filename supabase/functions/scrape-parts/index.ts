// POST /functions/v1/scrape-parts
// body: { part_id?: uuid, issue_id?: uuid, country?: string (ISO, default "LT"), wait?: boolean }
// Searches online shops for each part (Firecrawl), extracts offers with Claude, stores part_offers.
// part.status: identified -> searching -> found | not_found
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  adminClient, CLAUDE_FAST_MODEL, claudeJSON, firecrawlSearch, handle, HttpError, json, readBody,
  requireUser, runMaybeBackground,
} from "../_shared/util.ts";

const COUNTRY_NAMES: Record<string, string> = {
  LT: "Lithuania", LV: "Latvia", EE: "Estonia", PL: "Poland", DE: "Germany", US: "United States", GB: "United Kingdom",
};

interface Offers {
  offers: {
    result_index: number;
    shop_name: string;
    title: string;
    price: number;
    currency: string;
    availability: "in_stock" | "out_of_stock" | "preorder" | "unknown";
    shipping_info: string;
    match_score: number;
  }[];
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["offers"],
  properties: {
    offers: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["result_index", "shop_name", "title", "price", "currency", "availability", "shipping_info", "match_score"],
        properties: {
          result_index: { type: "integer", description: "Index of the search result this offer comes from" },
          shop_name: { type: "string" },
          title: { type: "string" },
          price: { type: "number", description: "Unit price; -1 if not shown" },
          currency: { type: "string", description: "ISO code, e.g. EUR" },
          availability: { type: "string", enum: ["in_stock", "out_of_stock", "preorder", "unknown"] },
          shipping_info: { type: "string" },
          match_score: { type: "number", description: "0..1 how well the product matches the needed part" },
        },
      },
    },
  },
};

const SYSTEM = `You extract purchasable product offers from web shop search results.
Only return results that are actual product pages or listings where the item can be bought. Skip forums, manuals, articles and category pages without a specific product.
match_score: 1.0 = exact part number match for the given device, 0.7 = compatible/equivalent part, <0.4 = unlikely to fit. Be strict.`;

Deno.serve(handle(async (req) => {
  const admin = adminClient();
  const user = await requireUser(req, admin);
  const body = await readBody<{ part_id?: string; issue_id?: string; country?: string; wait?: boolean }>(req);
  if (!body.part_id && !body.issue_id) throw new HttpError(400, "part_id or issue_id is required");

  let q = admin.from("parts").select("id, device_id, issue_id, name, part_number, manufacturer, search_query, status");
  q = body.part_id ? q.eq("id", body.part_id) : q.eq("issue_id", body.issue_id!).in("status", ["identified", "not_found"]);
  const { data: parts, error } = await q;
  if (error) throw error;
  if (!parts?.length) return json({ status: "nothing_to_search", parts: 0 });

  const deviceIds = [...new Set(parts.map((p) => p.device_id))];
  const { data: devices } = await admin.from("devices").select("id, user_id, brand, model").in("id", deviceIds);
  const devMap = new Map((devices ?? []).map((d) => [d.id, d]));
  if (parts.some((p) => devMap.get(p.device_id)?.user_id !== user.id)) throw new HttpError(404, "Part not found");

  const country = (body.country ?? "LT").toUpperCase();

  const jobs: { part: typeof parts[number]; jobId: string; query: string }[] = [];
  for (const part of parts) {
    const dev = devMap.get(part.device_id)!;
    const query = (part.search_query?.trim() ||
      [part.part_number, part.manufacturer, part.name, dev.brand, dev.model].filter(Boolean).join(" ")) + " buy";
    const { data: job, error: jErr } = await admin.from("scrape_jobs").insert({
      job_type: "parts", status: "running", part_id: part.id, requested_by: user.id, query,
      attempts: 1, started_at: new Date().toISOString(),
    }).select("id").single();
    if (jErr) throw jErr;
    await admin.from("parts").update({ status: "searching" }).eq("id", part.id);
    jobs.push({ part, jobId: job.id, query });
  }

  const work = (async () => {
    const summary: { part_id: string; offers: number; status: string; error?: string }[] = [];
    for (const { part, jobId, query } of jobs) {
      const dev = devMap.get(part.device_id)!;
      try {
        let results = await firecrawlSearch({
          query, limit: 6, markdown: true, country, location: COUNTRY_NAMES[country],
        });
        if (results.length < 2) results = await firecrawlSearch({ query, limit: 6, markdown: true });

        let offers: Offers["offers"] = [];
        if (results.length) {
          const listing = results.map((r, i) =>
            `### result ${i}\nURL: ${r.url}\nTITLE: ${r.title ?? ""}\nDESCRIPTION: ${r.description ?? ""}\nPAGE:\n${(r.markdown ?? "").slice(0, 4000)}`
          ).join("\n\n");
          const prompt = `Needed part: ${part.name}\nPart number: ${part.part_number ?? "unknown"}\n` +
            `Manufacturer: ${part.manufacturer ?? "unknown"}\nFor device: ${dev.brand ?? ""} ${dev.model ?? ""}\n\nSEARCH RESULTS:\n${listing}`;
          const r = await claudeJSON<Offers>({
            system: SYSTEM, user: prompt, schema: SCHEMA, model: CLAUDE_FAST_MODEL(), maxTokens: 6000,
          });
          offers = r.data.offers.filter((o) => results[o.result_index]);
        }

        if (offers.length) {
          await admin.from("part_offers").delete().eq("part_id", part.id);
          const { error: oErr } = await admin.from("part_offers").insert(offers.map((o) => ({
            part_id: part.id, url: results[o.result_index].url, shop_name: o.shop_name || null, title: o.title || null,
            price: o.price >= 0 ? o.price : null, currency: o.currency || "EUR", availability: o.availability,
            shipping_info: o.shipping_info || null, match_score: Math.min(1, Math.max(0, o.match_score)),
            raw: { query, search_title: results[o.result_index].title, description: results[o.result_index].description },
          })));
          if (oErr) throw oErr;
        }
        const status = offers.length ? "found" : "not_found";
        await admin.from("parts").update({ status }).eq("id", part.id);
        await admin.from("scrape_jobs").update({
          status: "done", result_count: offers.length, finished_at: new Date().toISOString(),
        }).eq("id", jobId);
        summary.push({ part_id: part.id, offers: offers.length, status });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("part search", part.id, msg);
        await admin.from("parts").update({ status: "identified" }).eq("id", part.id);
        await admin.from("scrape_jobs").update({ status: "failed", error: msg, finished_at: new Date().toISOString() }).eq("id", jobId);
        summary.push({ part_id: part.id, offers: 0, status: "failed", error: msg });
      }
    }
    return { parts: summary };
  })();

  const result = await runMaybeBackground(work, body.wait === true);
  return result ? json(result) : json({ status: "running", job_ids: jobs.map((j) => j.jobId) }, 202);
}));
