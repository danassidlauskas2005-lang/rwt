// POST /functions/v1/scrape-docs
// body: { device_id: uuid, issue_id?: uuid, force?: boolean, wait?: boolean }
// Finds manuals / service docs for the device's brand+model with Firecrawl, stores them in
// device_docs (shared per device_model), chunks them into document_chunks (Postgres full-text search).
// Credit limit: at most ONE Firecrawl lookup per (machine, problem). issue_id omitted = the machine-setup lookup.
// Enforced atomically by unique index scrape_jobs_docs_once_per_device_issue; force does not bypass it.
// Accounts created after the AI credit limit: one manual lookup in total (claim_ai_credit 'docs').
// Cached hits (docs already found for this model) cost nothing.
// Progress is visible via realtime on scrape_jobs and device_models.docs_status.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  adminClient, chunkText, claimCredit, cleanMarkdown, firecrawlSearch, type FirecrawlWebResult, handle, HttpError, json,
  loadOwnedDevice, readBody, refundCredit, requireUser, runMaybeBackground,
} from "../_shared/util.ts";

const MAX_DOCS = 4;
const MIN_CHARS = 1500;

/** Real manual content, not a shop page or a list of links: mentions the model and has real sentences */
function scoreDoc(r: FirecrawlWebResult, text: string, model: string, brand: string): number {
  if (text.length < MIN_CHARS) return -1;
  const lines = text.split("\n");
  const shortShare = lines.filter((l) => l.length < 40).length / lines.length;
  if (shortShare > 0.75) return -1; // menus, link lists, index pages
  const low = text.toLowerCase();
  const modelKey = model.toLowerCase().replace(/[\s-]+/g, "");
  const squashed = low.replace(/[\s-]+/g, "");
  const modelHits = squashed.split(modelKey).length - 1;
  if (modelHits === 0) return -1;
  const brandHits = low.split(brand.toLowerCase()).length - 1;
  const manualWords = (low.match(/\b(maintenance|troubleshoot\w*|warning|caution|replace|inspect|torque|fault|error code|service interval|lubric\w*|filter)\b/g) ?? []).length;
  const isPdf = r.category === "pdf" || /\.pdf(\?|$)/i.test(r.url);
  return Math.min(modelHits, 20) * 2 + Math.min(brandHits, 10) + Math.min(manualWords, 40) + (isPdf ? 25 : 0) - shortShare * 20;
}
const MAX_CHUNKS_TOTAL = 60;
const MAX_DOC_CHARS = 120_000;

function guessDocType(url: string, title: string): string {
  const s = `${url} ${title}`.toLowerCase();
  if (/service[\s_-]?manual|repair manual|workshop/.test(s)) return "service_manual";
  if (/datasheet|data sheet|spec/.test(s)) return "datasheet";
  if (/parts? (list|catalog|diagram)|exploded/.test(s)) return "parts_list";
  if (/faq|troubleshoot|support|help/.test(s)) return "faq";
  if (/manual|guide|instruction|\.pdf/.test(s)) return "manual";
  return "other";
}

Deno.serve(handle(async (req) => {
  const admin = adminClient();
  const user = await requireUser(req, admin);
  const body = await readBody<{ device_id?: string; issue_id?: string; force?: boolean; wait?: boolean }>(req);
  if (!body.device_id) throw new HttpError(400, "device_id is required");

  const device = await loadOwnedDevice(admin, user.id, body.device_id);
  if (!device.device_model_id || !device.brand || !device.model) {
    throw new HttpError(400, "Device needs brand and model before docs can be scraped");
  }

  let issueId: string | null = null;
  if (body.issue_id) {
    const { data: iss } = await admin.from("issues").select("id, device_id").eq("id", body.issue_id).maybeSingle();
    if (!iss || iss.device_id !== device.id) throw new HttpError(404, "Issue not found");
    issueId = iss.id;
  }

  const { data: model } = await admin.from("device_models")
    .select("id, brand, model, category, docs_status").eq("id", device.device_model_id).single();
  if (!model) throw new HttpError(404, "Device model not found");

  if (!body.force && (model.docs_status === "done" || model.docs_status === "scraping" || model.docs_status === "queued")) {
    const { count } = await admin.from("device_docs").select("id", { count: "exact", head: true })
      .eq("device_model_id", model.id);
    return json({ status: model.docs_status, device_model_id: model.id, docs: count ?? 0, cached: true });
  }

  const query = `${model.brand} ${model.model} manual`;
  const query2 = `${model.brand} ${model.model} ${model.category ?? ""} maintenance troubleshooting service`.replace(/\s+/g, " ").trim();

  // claim the one allowed lookup for this (machine, problem); unique index makes this race-safe
  const { data: job, error: jobErr } = await admin.from("scrape_jobs").insert({
    job_type: "docs", status: "running", device_model_id: model.id, device_id: device.id, issue_id: issueId,
    requested_by: user.id, query, attempts: 1, started_at: new Date().toISOString(),
  }).select("id").single();
  if (jobErr) {
    if (jobErr.code === "23505") {
      let q = admin.from("scrape_jobs").select("id, status, result_count, error, finished_at")
        .eq("job_type", "docs").eq("device_id", device.id);
      q = issueId ? q.eq("issue_id", issueId) : q.is("issue_id", null);
      const { data: prev } = await q.maybeSingle();
      return json({
        status: "limit_reached", device_model_id: model.id, issue_id: issueId, previous_job: prev,
        message: issueId
          ? "Manuals were already looked up once for this machine and problem."
          : "Manuals were already looked up once for this machine.",
      });
    }
    throw jobErr;
  }

  // account credit (new accounts: one lookup in total). No credit left: undo the job claim.
  try {
    await claimCredit(admin, user.id, "docs");
  } catch (e) {
    await admin.from("scrape_jobs").delete().eq("id", job.id);
    throw e;
  }
  await admin.from("device_models").update({ docs_status: "scraping" }).eq("id", model.id);

  const work = (async () => {
    try {
      // 1) PDFs (real manuals), 2) normal web pages about maintenance/troubleshooting
      const [pdfs, web] = await Promise.all([
        firecrawlSearch({ query, limit: 6, markdown: true, categories: ["pdf"] }).catch((e) => { console.error("pdf search", e); return []; }),
        firecrawlSearch({ query: query2, limit: 6, markdown: true }).catch((e) => { console.error("web search", e); return []; }),
      ]);
      const seen = new Set<string>();
      const usable = [...pdfs, ...web]
        .filter((r) => r.url && !seen.has(r.url.split("?")[0]) && seen.add(r.url.split("?")[0]))
        .map((r) => {
          const text = cleanMarkdown(r.markdown ?? "");
          return { r, text, score: scoreDoc(r, text, model.model, model.brand) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_DOCS);
      console.log("docs", usable.map((u) => [u.score.toFixed(1), u.r.url]));

      if (body.force && usable.length) {
        await admin.from("device_docs").delete().eq("device_model_id", model.id).eq("source", "firecrawl");
      }

      let chunkBudget = MAX_CHUNKS_TOTAL;
      let docsSaved = 0;
      let chunksSaved = 0;
      for (const { r, text } of usable) {
        const title = (r.title ?? (r.metadata?.title as string) ?? r.url).slice(0, 300);
        const content = text.slice(0, MAX_DOC_CHARS);
        const { data: doc, error } = await admin.from("device_docs").insert({
          device_model_id: model.id, brand: model.brand, model: model.model,
          source: "firecrawl", source_url: r.url, title, doc_type: guessDocType(r.url, title),
          content_text: content, search_query: query, status: "done", fetched_at: new Date().toISOString(),
        }).select("id").single();
        if (error) { console.error("doc insert", error); continue; }
        docsSaved++;

        const perDoc = Math.max(5, Math.floor(MAX_CHUNKS_TOTAL / usable.length));
        const chunks = chunkText(content).slice(0, Math.min(perDoc, chunkBudget));
        chunkBudget -= chunks.length;
        // full-text index (document_chunks.fts) is generated by Postgres; no embeddings needed
        const rows = chunks.map((c, i) => ({
          doc_id: doc.id, device_model_id: model.id, chunk_index: i, content: c,
          token_count: Math.ceil(c.length / 4),
        }));
        if (rows.length) {
          const { error: cErr } = await admin.from("document_chunks").insert(rows);
          if (cErr) console.error("chunk insert", cErr); else chunksSaved += rows.length;
        }
        if (chunkBudget <= 0) break;
      }

      const ok = docsSaved > 0;
      await admin.from("scrape_jobs").update({
        status: ok ? "done" : "failed", result_count: docsSaved,
        error: ok ? null : "No usable documentation found", finished_at: new Date().toISOString(),
      }).eq("id", job.id);
      await admin.from("device_models").update({
        docs_status: ok ? "done" : "failed", docs_scraped_at: new Date().toISOString(),
      }).eq("id", model.id);
      return { job_id: job.id, status: ok ? "done" : "failed", docs: docsSaved, chunks: chunksSaved };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await admin.from("scrape_jobs").update({ status: "failed", error: msg, finished_at: new Date().toISOString() }).eq("id", job.id);
      await admin.from("device_models").update({ docs_status: "failed" }).eq("id", model.id);
      await refundCredit(admin, user.id, "docs");
      throw e;
    }
  })();

  const result = await runMaybeBackground(work, body.wait === true);
  return result ? json(result) : json({ job_id: job.id, status: "running", device_model_id: model.id }, 202);
}));
