import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2.49.4";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-node-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return json({ error: "Use POST" }, 405);
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: e instanceof Error ? e.message : String(e) }, 500);
    }
  };
}

function secretKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const k = JSON.parse(raw)?.default;
      if (k) return k;
    } catch { /* fall through */ }
  }
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!legacy) throw new Error("No Supabase secret key in function environment");
  return legacy;
}

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function bearer(req: Request): string | null {
  const h = req.headers.get("Authorization") ?? "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

/** Validates the caller's Supabase Auth session JWT. */
export async function requireUser(req: Request, admin: SupabaseClient): Promise<User> {
  const token = bearer(req);
  if (!token || token.startsWith("sb_")) throw new HttpError(401, "Sign in required (missing user session token)");
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Invalid or expired session");
  return data.user;
}

// ---------- AI / scraping credits (accounts created after the limit: 1 of each) ----------

export type CreditKind = "docs" | "ai" | "parts";
const CREDIT_MSG: Record<CreditKind, string> = {
  docs: "New accounts can look up manuals once, and this account has used it. AI credits are limited for this demo.",
  ai: "New accounts get one AI answer, and this account has used it. AI credits are limited for this demo.",
  parts: "New accounts get one parts search, and this account has used it. AI credits are limited for this demo.",
};

/** Uses one credit, or throws 429 when this (limited) account has none left. Unlimited accounts always pass. */
export async function claimCredit(admin: SupabaseClient, userId: string, kind: CreditKind): Promise<void> {
  const { data, error } = await admin.rpc("claim_ai_credit", { p_user: userId, p_kind: kind });
  if (error) throw error;
  if (data !== true) throw new HttpError(429, CREDIT_MSG[kind]);
}

/** Gives a credit back when nothing was sent to an external API after all. */
export async function refundCredit(admin: SupabaseClient, userId: string, kind: CreditKind): Promise<void> {
  const { error } = await admin.rpc("refund_ai_credit", { p_user: userId, p_kind: kind });
  if (error) console.error("refund credit", error);
}

export async function loadOwnedDevice(admin: SupabaseClient, userId: string, deviceId: string) {
  const { data, error } = await admin
    .from("devices")
    .select("id, user_id, name, brand, model, category, device_model_id, status")
    .eq("id", deviceId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.user_id !== userId) throw new HttpError(404, "Device not found");
  return data;
}

export async function readBody<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

/** Run work in the background unless the caller asked to wait. */
export function runMaybeBackground<T>(work: Promise<T>, wait: boolean): Promise<T | null> {
  if (wait) return work;
  const guarded = work.catch((e) => console.error("background task failed", e));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(guarded);
  return Promise.resolve(null);
}

// ---------- Firecrawl ----------

export interface FirecrawlWebResult {
  url: string;
  category?: string;
  title?: string;
  description?: string;
  markdown?: string | null;
  metadata?: Record<string, unknown>;
}

export async function firecrawlSearch(opts: {
  query: string;
  limit?: number;
  markdown?: boolean;
  country?: string;
  location?: string;
  categories?: string[];
}): Promise<FirecrawlWebResult[]> {
  const key = Deno.env.get("FIRECRAWL_API_KEY");
  if (!key) throw new Error("FIRECRAWL_API_KEY secret is not set");
  const body: Record<string, unknown> = {
    query: opts.query.slice(0, 500),
    limit: opts.limit ?? 5,
    sources: [{ type: "web" }],
    timeout: 60000,
    ignoreInvalidURLs: true,
  };
  if (opts.markdown) body.scrapeOptions = { formats: [{ type: "markdown" }], onlyMainContent: true };
  if (opts.country) body.country = opts.country;
  if (opts.location) body.location = opts.location;
  if (opts.categories?.length) body.categories = opts.categories;
  const res = await fetch("https://api.firecrawl.dev/v2/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out?.success === false) {
    throw new Error(`Firecrawl search failed (${res.status}): ${out?.error ?? JSON.stringify(out).slice(0, 300)}`);
  }
  return (out?.data?.web ?? []) as FirecrawlWebResult[];
}

// ---------- Claude ----------

export const CLAUDE_MODEL = () => Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
export const CLAUDE_FAST_MODEL = () => Deno.env.get("ANTHROPIC_FAST_MODEL") ?? "claude-haiku-5-5";

export async function claudeJSON<T>(opts: {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  model?: string;
  maxTokens?: number;
}): Promise<{ data: T; model: string; inputTokens: number; outputTokens: number }> {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("ANTHROPIC_API_KEY secret is not set");
  const model = opts.model ?? CLAUDE_MODEL();
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: opts.maxTokens ?? 8000,
      system: opts.system,
      messages: [{ role: "user", content: opts.user }],
      output_config: { format: { type: "json_schema", schema: opts.schema } },
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude API error (${res.status}): ${out?.error?.message ?? JSON.stringify(out).slice(0, 300)}`);
  if (out.stop_reason === "refusal") throw new Error("Claude declined to answer this request");
  if (out.stop_reason === "max_tokens") throw new Error("Claude response was cut off (max_tokens)");
  // deno-lint-ignore no-explicit-any
  const text = (out.content ?? []).find((b: any) => b.type === "text")?.text;
  if (!text) throw new Error("Claude returned no text block");
  return {
    data: JSON.parse(text) as T,
    model: out.model ?? model,
    inputTokens: out.usage?.input_tokens ?? 0,
    outputTokens: out.usage?.output_tokens ?? 0,
  };
}

// ---------- Text + embeddings ----------

/** Strip images, turn [text](url) into text, drop empty link lines. Keeps the readable words. */
export function cleanMarkdown(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .split("\n").map((l) => l.trim()).filter((l) => l && !/^[-*#>|\s]*$/.test(l)).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function chunkText(text: string, size = 1200, overlap = 150): string[] {
  const clean = text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const paras = clean.split(/\n\n/);
  const chunks: string[] = [];
  let cur = "";
  for (const p of paras) {
    if ((cur + "\n\n" + p).length > size && cur) {
      chunks.push(cur.trim());
      cur = cur.slice(-overlap) + "\n\n" + p;
    } else {
      cur = cur ? cur + "\n\n" + p : p;
    }
    while (cur.length > size * 1.5) {
      chunks.push(cur.slice(0, size).trim());
      cur = cur.slice(size - overlap);
    }
  }
  if (cur.trim().length > 40) chunks.push(cur.trim());
  return chunks;
}

// deno-lint-ignore no-explicit-any
let _embedder: any = null;
export async function embed(text: string): Promise<number[]> {
  // deno-lint-ignore no-explicit-any
  if (!_embedder) _embedder = new (globalThis as any).Supabase.ai.Session("gte-small");
  const out = await _embedder.run(text.slice(0, 2000), { mean_pool: true, normalize: true });
  return Array.from(out as number[]);
}

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
