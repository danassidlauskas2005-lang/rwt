// POST /functions/v1/diagnose
// body: { issue_id: uuid, message?: string, search_parts?: boolean, wait?: boolean (default true) }
// 1. stores the user's message (if given) in ai_messages
// 2. builds context: get_ai_context (device, model, conversation, past issues+repairs, 24h sensors,
//    components incl. the aeration fan state) + top documentation chunks (search_document_chunks, full-text)
// 3. asks Claude for a structured diagnosis (+ machine actions: run the fan, open the fan fix guide)
// 4. writes assistant ai_message + recommendations + parts; optionally starts scrape-parts
// Manual lookup (scrape-docs) is triggered at most once per (machine, issue).
// Accounts created after the AI credit limit: one AI answer in total (claim_ai_credit 'ai'); refunded if the AI fails.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  adminClient, claimCredit, CLAUDE_FAST_MODEL, claudeJSON, handle, HttpError, json, readBody, refundCredit, requireUser,
  runMaybeBackground,
} from "../_shared/util.ts";

interface Diagnosis {
  reply: string;
  diagnosis: {
    summary: string;
    likely_causes: { cause: string; probability: number; evidence: string }[];
    severity: "low" | "medium" | "high" | "critical";
    confidence: number;
    safety_warnings: string[];
  };
  recommendations: {
    type: "diagnosis" | "repair_step" | "safety" | "scheduled";
    title: string;
    body: string;
    severity: "low" | "medium" | "high" | "critical";
    steps: string[];
    confidence: number;
  }[];
  parts: {
    name: string;
    part_number: string;
    manufacturer: string;
    quantity: number;
    reason: string;
    search_query: string;
  }[];
  actions: { type: "fan_on" | "fan_off" | "fan_auto_on" | "fan_fix_guide"; reason: string }[];
  follow_up_questions: string[];
  needs_technician: boolean;
  sources_used: number[];
  sources?: { n: number; title: string; url: string | null }[];
}

const SEV = { type: "string", enum: ["low", "medium", "high", "critical"] };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "diagnosis", "recommendations", "parts", "actions", "follow_up_questions", "needs_technician", "sources_used"],
  properties: {
    reply: { type: "string", description: "Markdown answer shown to the user, in the user's language" },
    diagnosis: {
      type: "object",
      additionalProperties: false,
      required: ["summary", "likely_causes", "severity", "confidence", "safety_warnings"],
      properties: {
        summary: { type: "string" },
        likely_causes: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["cause", "probability", "evidence"],
            properties: {
              cause: { type: "string" },
              probability: { type: "number", description: "0..1" },
              evidence: { type: "string" },
            },
          },
        },
        severity: SEV,
        confidence: { type: "number", description: "0..1" },
        safety_warnings: { type: "array", items: { type: "string" } },
      },
    },
    recommendations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "title", "body", "severity", "steps", "confidence"],
        properties: {
          type: { type: "string", enum: ["diagnosis", "repair_step", "safety", "scheduled"] },
          title: { type: "string" },
          body: { type: "string" },
          severity: SEV,
          steps: { type: "array", items: { type: "string" } },
          confidence: { type: "number", description: "0..1" },
        },
      },
    },
    parts: {
      type: "array",
      description: "Replacement parts likely needed. Empty if none.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "part_number", "manufacturer", "quantity", "reason", "search_query"],
        properties: {
          name: { type: "string" },
          part_number: { type: "string", description: "Empty string if unknown" },
          manufacturer: { type: "string", description: "Empty string if unknown" },
          quantity: { type: "integer" },
          reason: { type: "string" },
          search_query: { type: "string", description: "Web shop search query to buy this exact part" },
        },
      },
    },
    actions: {
      type: "array",
      description:
        "One-tap machine actions shown as buttons. Only for devices with a controllable fan component. Empty otherwise.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "reason"],
        properties: {
          type: { type: "string", enum: ["fan_on", "fan_off", "fan_auto_on", "fan_fix_guide"] },
          reason: { type: "string", description: "One short sentence, user's language" },
        },
      },
    },
    follow_up_questions: { type: "array", items: { type: "string" } },
    needs_technician: { type: "boolean" },
    sources_used: {
      type: "array",
      description: "Numbers of the [doc N] excerpts your answer actually relies on. Empty if none were useful.",
      items: { type: "integer" },
    },
  },
};

const SYSTEM = `You are a senior maintenance and repair engineer assisting technicians who maintain devices and machines.
You receive: the device record, its model, the current issue, the full conversation so far, past issues with the repairs that were done (and whether earlier AI advice helped), the maintenance log, optional 24h sensor statistics (temperature, vibration; null means no sensors - work without them), the machine's components (structure, and for a controllable fan: simulated, commanded_on, running, auto_mode, thresholds, fault), and excerpts from the manufacturer documentation.
Rules:
- Ground the diagnosis in the documentation excerpts when relevant and cite them inline as [doc 2]. List every excerpt you relied on in sources_used. Do not invent part numbers; leave part_number empty if not in the docs.
- Some excerpts may be irrelevant (shop pages, link lists, another model). Ignore those and do not cite them. If no excerpt is useful, say in one short sentence that the answer is based on general engineering knowledge, not the manufacturer's manual.
- Learn from history: if a past repair with the same symptoms did not fix the problem or ai_helpful=false, do not repeat that advice blindly.
- Rank likely causes by probability. Prefer cheap, safe checks first.
- Always include safety warnings for mains voltage, pressure, heat, rotating parts, refrigerants, etc.
- Only list parts that are plausibly needed now.
- If information is missing, ask concrete follow_up_questions.
- Grain silo with an aeration fan component:
  - High grain temperature: aeration is the first step. If the fan is not commanded on, add action fan_on (and fan_auto_on if auto_mode is false). Remind that the roof vent must be open while the fan runs, and to check for a hot spot by probing.
  - Fan commanded on but running is false, a fault is set, or the temperature keeps rising while the fan should run: treat "fan not working" as a likely cause, add action fan_fix_guide, and give a repair_step recommendation with the checks in this order: lock out power at the isolator; check the controller relay/contactor; check the breaker and the motor thermal overload; check the inlet screen and duct for blockage; with power off, turn the impeller by hand (stiff or grinding = bearings); motor hums but does not turn = start capacitor or lost phase (electrician); restore power and confirm it runs.
  - simulated = true: the fan is controlled from Rwt with no hardware feedback; treat running as its real state and do not ask about sensor or module confirmation.
  - Never add fan_off while the grain temperature is above the warning threshold.
- Write "reply" and all user-facing text in the same language as the user's latest message (e.g. Lithuanian or English). Keep it concise and practical.`;

function clamp01(n: number) {
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
}

Deno.serve(handle(async (req) => {
  const admin = adminClient();
  const user = await requireUser(req, admin);
  const body = await readBody<{ issue_id?: string; message?: string; search_parts?: boolean; wait?: boolean }>(req);
  if (!body.issue_id) throw new HttpError(400, "issue_id is required");

  const { data: issue } = await admin.from("issues")
    .select("id, device_id, user_id, title, description, status, severity, symptoms")
    .eq("id", body.issue_id).maybeSingle();
  if (!issue) throw new HttpError(404, "Issue not found");
  const { data: device } = await admin.from("devices")
    .select("id, user_id, brand, model, device_model_id").eq("id", issue.device_id).single();
  if (!device || (device.user_id !== user.id && issue.user_id !== user.id)) throw new HttpError(404, "Issue not found");

  // account credit (new accounts: one AI answer in total). Throws 429 before anything is stored.
  await claimCredit(admin, user.id, "ai");

  const message = body.message?.trim();
  if (message) {
    const { error } = await admin.from("ai_messages").insert({
      device_id: issue.device_id, issue_id: issue.id, user_id: user.id, role: "user", content: message,
    });
    if (error) throw error;
  }

  // placeholder assistant message so the UI can show "thinking" via realtime
  const { data: pending, error: pErr } = await admin.from("ai_messages").insert({
    device_id: issue.device_id, issue_id: issue.id, user_id: user.id, role: "assistant",
    content: "", status: "pending",
  }).select("id").single();
  if (pErr) throw pErr;

  if (issue.status === "open") await admin.from("issues").update({ status: "diagnosing" }).eq("id", issue.id);

  // make sure documentation exists for this model (fire-and-forget), max one lookup per (machine, issue)
  if (device.device_model_id) {
    const { data: m } = await admin.from("device_models").select("docs_status").eq("id", device.device_model_id).single();
    if (m && (m.docs_status === "none" || m.docs_status === "failed")) {
      const { count: used } = await admin.from("scrape_jobs").select("id", { count: "exact", head: true })
        .eq("job_type", "docs").eq("device_id", device.id).eq("issue_id", issue.id);
      if (!used) {
        const p = fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/scrape-docs`, {
          method: "POST",
          headers: { Authorization: req.headers.get("Authorization")!, "Content-Type": "application/json" },
          body: JSON.stringify({ device_id: device.id, issue_id: issue.id }),
        }).catch((e) => console.error("scrape-docs trigger", e));
        // deno-lint-ignore no-explicit-any
        (globalThis as any).EdgeRuntime?.waitUntil?.(p);
      }
    }
  }

  const work = (async () => {
    try {
      const { data: ctx, error: ctxErr } = await admin.rpc("get_ai_context", {
        p_device_id: issue.device_id, p_issue_id: issue.id, p_history_limit: 10,
      });
      if (ctxErr) throw ctxErr;
      const hasFan = Array.isArray(ctx?.components) &&
        // deno-lint-ignore no-explicit-any
        ctx.components.some((c: any) => c.kind === "fan" && c.control);

      // RAG over documentation
      let docs: { id: number; doc_id: string; content: string; rank: number }[] = [];
      if (device.device_model_id) {
        const raw = [issue.title, issue.description, message].filter(Boolean).join(" ");
        // Manuals are mostly English; the user may write Lithuanian. Turn the problem into English manual keywords.
        let q = raw;
        try {
          const kw = await claudeJSON<{ keywords: string[] }>({
            model: CLAUDE_FAST_MODEL(),
            maxTokens: 1000,
            system: "You turn a machine problem description into English search keywords for finding the relevant sections of the manufacturer's manual (component names, symptoms, fault terms, maintenance terms). Return 8-15 single words or short terms.",
            user: `Device: ${device.brand ?? ""} ${device.model ?? ""}\nProblem: ${raw}`,
            schema: {
              type: "object", additionalProperties: false, required: ["keywords"],
              properties: { keywords: { type: "array", items: { type: "string" } } },
            },
          });
          q = `${kw.data.keywords.join(" ")} ${raw}`;
        } catch (e) { console.error("keywords", e); }
        const { data, error } = await admin.rpc("search_document_chunks", {
          p_query: q, p_device_model_id: device.device_model_id, match_count: 8,
        });
        if (error) console.error("rag", error);
        docs = data ?? [];
        if (docs.length === 0) {
          const { data } = await admin.from("document_chunks").select("id, doc_id, content")
            .eq("device_model_id", device.device_model_id).order("chunk_index").limit(4);
          docs = (data ?? []).map((d) => ({ ...d, rank: 0 }));
        }
      }

      // title + URL per excerpt, so the AI knows what it is reading and the UI can link the sources
      const docIds = [...new Set(docs.map((d) => d.doc_id))];
      const { data: docMeta } = docIds.length
        ? await admin.from("device_docs").select("id, title, source_url").in("id", docIds)
        : { data: [] as { id: string; title: string | null; source_url: string | null }[] };
      const metaOf = new Map((docMeta ?? []).map((m) => [m.id, m]));
      const docText = docs.length
        ? docs.map((d, i) => {
          const m = metaOf.get(d.doc_id);
          return `[doc ${i + 1}] "${m?.title ?? "Untitled"}" (${m?.source_url ?? "no url"})\n${d.content}`;
        }).join("\n\n---\n\n")
        : "(no documentation available yet)";

      const userPrompt = `CONTEXT (JSON):\n${JSON.stringify(ctx, null, 1)}\n\nDOCUMENTATION EXCERPTS:\n${docText}\n\n` +
        (message ? `LATEST USER MESSAGE:\n${message}` : `Give an initial diagnosis for the current issue.`);

      const r = await claudeJSON<Diagnosis>({ system: SYSTEM, user: userPrompt, schema: SCHEMA, maxTokens: 12000 });
      const d = r.data;
      d.actions = hasFan ? (d.actions ?? []).filter((a, i, all) => all.findIndex((b) => b.type === a.type) === i) : [];
      d.sources = [...new Set(d.sources_used ?? [])]
        .filter((n) => docs[n - 1])
        .map((n) => {
          const m = metaOf.get(docs[n - 1].doc_id);
          return { n, title: m?.title ?? "Manual", url: m?.source_url ?? null };
        });

      await admin.from("ai_messages").update({
        content: d.reply, structured: d, status: "complete", model: r.model,
        input_tokens: r.inputTokens, output_tokens: r.outputTokens,
        context_snapshot: { context: ctx, doc_chunk_ids: docs.map((x) => x.id) },
      }).eq("id", pending.id);

      // recommendations
      const sourceDoc = docs[0]?.doc_id ?? null;
      let recIds: string[] = [];
      if (d.recommendations?.length) {
        const { data: recs } = await admin.from("recommendations").insert(d.recommendations.map((x) => ({
          device_id: issue.device_id, issue_id: issue.id, ai_message_id: pending.id,
          type: x.type, title: x.title, body: x.body, severity: x.severity,
          steps: x.steps, confidence: clamp01(x.confidence), source_doc_id: sourceDoc,
        }))).select("id");
        recIds = (recs ?? []).map((x) => x.id);
      }

      // parts (skip ones already identified for this issue)
      let partIds: string[] = [];
      if (d.parts?.length) {
        const { data: existing } = await admin.from("parts").select("name").eq("issue_id", issue.id);
        const have = new Set((existing ?? []).map((p) => p.name.toLowerCase().trim()));
        const fresh = d.parts.filter((p) => !have.has(p.name.toLowerCase().trim()));
        if (fresh.length) {
          const { data: parts } = await admin.from("parts").insert(fresh.map((p) => ({
            issue_id: issue.id, device_id: issue.device_id, ai_message_id: pending.id,
            recommendation_id: recIds[0] ?? null, name: p.name,
            part_number: p.part_number || null, manufacturer: p.manufacturer || null,
            quantity: Math.max(1, Math.round(p.quantity || 1)), reason: p.reason, search_query: p.search_query,
          }))).select("id");
          partIds = (parts ?? []).map((p) => p.id);
        }
      }

      // escalate issue severity if AI thinks it's worse
      const order = ["low", "medium", "high", "critical"];
      if (order.indexOf(d.diagnosis.severity) > order.indexOf(issue.severity)) {
        await admin.from("issues").update({ severity: d.diagnosis.severity }).eq("id", issue.id);
      }

      if (body.search_parts && partIds.length) {
        const p = fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/scrape-parts`, {
          method: "POST",
          headers: { Authorization: req.headers.get("Authorization")!, "Content-Type": "application/json" },
          body: JSON.stringify({ issue_id: issue.id }),
        }).catch((e) => console.error("scrape-parts trigger", e));
        // deno-lint-ignore no-explicit-any
        (globalThis as any).EdgeRuntime?.waitUntil?.(p);
      }

      return { message_id: pending.id, recommendation_ids: recIds, part_ids: partIds, result: d };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await admin.from("ai_messages").update({ status: "error", error: msg }).eq("id", pending.id);
      await refundCredit(admin, user.id, "ai");
      throw e;
    }
  })();

  const result = await runMaybeBackground(work, body.wait !== false);
  return result ? json(result) : json({ message_id: pending.id, status: "pending" }, 202);
}));
