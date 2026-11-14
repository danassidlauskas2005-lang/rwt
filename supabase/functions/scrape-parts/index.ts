// POST /functions/v1/scrape-parts
// body: { part_id?: uuid, issue_id?: uuid, query?: string, country?: string (ISO, default "LT"), wait?: boolean }
//   part_id            -> search that part again
//   issue_id           -> search every part of the issue that is not searched / not found / stuck
//   issue_id + query   -> the user typed a part: create it for the issue, then search it
// Firecrawl web search (+ page text) -> Claude extracts offers -> part_offers. Parts are searched in parallel.
// part.status: identified -> searching -> found | not_found;  part.search_error = last failure (shown in the UI)
// Accounts created after the AI credit limit: one search request in total (claim_ai_credit 'parts');
// refunded when every part search in the request failed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  adminClient, claimCredit, handle, HttpError, json, readBody, refundCredit, requireUser, runMaybeBackground,
} from "../_shared/util.ts";
import { findOffers } from "./search.ts";

const STUCK_MS = 4 * 60 * 1000; // a search older than this was killed (worker limit): may run again

Deno.serve(handle(async (req) => {
  const admin = adminClient();
  const user = await requireUser(req, admin);
  const body = await readBody<{ part_id?: string; issue_id?: string; query?: string; country?: string; wait?: boolean }>(req);
  if (!body.part_id && !body.issue_id) throw new HttpError(400, "part_id or issue_id is required");
  const typed = body.query?.trim().slice(0, 160);

  // the user typed a part to look for: create it on the issue (owner checked here)
  if (typed) {
    if (!body.issue_id) throw new HttpError(400, "issue_id is required with query");
    const { data: issue } = await admin.from("issues").select("id, device_id").eq("id", body.issue_id).maybeSingle();
    const { data: dev } = issue
      ? await admin.from("devices").select("id, user_id").eq("id", issue.device_id).maybeSingle()
      : { data: null };
    if (!issue || dev?.user_id !== user.id) throw new HttpError(404, "Issue not found");
    await claimCredit(admin, user.id, "parts");
    const { error } = await admin.from("parts").insert({
      issue_id: issue.id, device_id: issue.device_id, name: typed, search_query: typed, quantity: 1,
      reason: "You searched for this part.",
    });
    if (error) throw error;
  }

  const stuckBefore = new Date(Date.now() - STUCK_MS).toISOString();
  let q = admin.from("parts").select("id, device_id, issue_id, name, part_number, manufacturer, search_query, status, updated_at");
  q = body.part_id ? q.eq("id", body.part_id) : q.eq("issue_id", body.issue_id!);
  const { data: all, error } = await q;
  if (error) throw error;
  const parts = (all ?? []).filter((p) =>
    body.part_id
      ? p.status !== "searching" || p.updated_at < stuckBefore
      : p.status === "identified" || p.status === "not_found" || (p.status === "searching" && p.updated_at < stuckBefore)
  );
  if (!parts.length) return json({ status: "nothing_to_search", parts: 0 });

  const deviceIds = [...new Set(parts.map((p) => p.device_id))];
  const { data: devices } = await admin.from("devices").select("id, user_id, brand, model").in("id", deviceIds);
  const devMap = new Map((devices ?? []).map((d) => [d.id, d]));
  if (parts.some((p) => devMap.get(p.device_id)?.user_id !== user.id)) throw new HttpError(404, "Part not found");
  if (!typed) await claimCredit(admin, user.id, "parts");

  const country = (body.country ?? "LT").toUpperCase();

  const jobs: { part: typeof parts[number]; jobId: string }[] = [];
  for (const part of parts.slice(0, 6)) {
    const { data: job, error: jErr } = await admin.from("scrape_jobs").insert({
      job_type: "parts", status: "running", part_id: part.id, device_id: part.device_id, issue_id: part.issue_id,
      requested_by: user.id, query: part.search_query || part.name, attempts: 1, started_at: new Date().toISOString(),
    }).select("id").single();
    if (jErr) throw jErr;
    await admin.from("parts").update({ status: "searching", search_error: null }).eq("id", part.id);
    jobs.push({ part, jobId: job.id });
  }

  const searchOne = async ({ part, jobId }: typeof jobs[number]) => {
    const dev = devMap.get(part.device_id)!;
    try {
      const { query, offers } = await findOffers(part, dev, country);
      await admin.from("part_offers").delete().eq("part_id", part.id);
      if (offers.length) {
        const { error: oErr } = await admin.from("part_offers").insert(offers.map((o) => ({ part_id: part.id, ...o })));
        if (oErr) throw oErr;
      }
      const status = offers.length ? "found" : "not_found";
      await admin.from("parts").update({ status, search_error: null }).eq("id", part.id);
      await admin.from("scrape_jobs").update({
        status: "done", query, result_count: offers.length, finished_at: new Date().toISOString(),
      }).eq("id", jobId);
      return { part_id: part.id, offers: offers.length, status };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("part search", part.id, msg);
      await admin.from("parts").update({ status: "not_found", search_error: msg.slice(0, 300) }).eq("id", part.id);
      await admin.from("scrape_jobs").update({ status: "failed", error: msg, finished_at: new Date().toISOString() }).eq("id", jobId);
      return { part_id: part.id, offers: 0, status: "failed", error: msg };
    }
  };

  const work = Promise.all(jobs.map(searchOne)).then(async (parts) => {
    if (parts.every((p) => p.status === "failed")) await refundCredit(admin, user.id, "parts");
    return { parts };
  });
  const result = await runMaybeBackground(work, body.wait === true);
  return result ? json(result) : json({ status: "running", job_ids: jobs.map((j) => j.jobId) }, 202);
}));
