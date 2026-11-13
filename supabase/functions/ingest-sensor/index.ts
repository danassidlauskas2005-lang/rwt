// POST /functions/v1/ingest-sensor   (no user login; authenticated by the sensor node token)
// headers: x-node-token: <token from create_sensor_node RPC>   (or Authorization: Bearer <token>)
// body: { temp_c?, vib_rms?, vib_peak?, vib_dom_freq?, extra?, ts? }  or  { readings: [ ...same... ] }
// Server-side alerting (grain silo): temp_c >= WARN_C -> issue severity 'high', >= CRIT_C -> 'critical'.
// One open temp issue per device (escalates, never duplicates). Never auto-resolves, never lowers device status.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { adminClient, bearer, handle, HttpError, json, readBody, sha256Hex } from "../_shared/util.ts";

type Reading = {
  temp_c?: number; vib_rms?: number; vib_peak?: number; vib_dom_freq?: number;
  extra?: Record<string, unknown>; ts?: string;
};

const WARN_C = 20.0;
const CRIT_C = 30.0;
const STATUS_RANK: Record<string, number> = { ok: 0, warning: 1, broken: 2 };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

async function evaluateTempAlert(
  admin: SupabaseClient,
  node: { id: string; device_id: string },
  rows: { ts: string; temp_c: number | null }[],
): Promise<"opened" | "escalated" | null> {
  const withTemp = rows.filter((r) => r.temp_c !== null);
  if (!withTemp.length) return null;
  const latest = withTemp.reduce((a, b) => (Date.parse(b.ts) > Date.parse(a.ts) ? b : a));
  const t = latest.temp_c as number;
  if (t < WARN_C) return null;

  const sev = t >= CRIT_C ? "critical" : "high";
  const { data: device, error: devErr } = await admin.from("devices")
    .select("id, user_id, name, status").eq("id", node.device_id).maybeSingle();
  if (devErr) throw devErr;
  if (!device) return null;

  const title = sev === "critical"
    ? `Critical grain temperature ${t.toFixed(1)} °C`
    : `High grain temperature ${t.toFixed(1)} °C`;

  const { data: open, error: openErr } = await admin.from("issues")
    .select("id, severity")
    .eq("device_id", node.device_id).eq("sensor_key", "temperature")
    .not("status", "in", "(resolved,closed)")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (openErr) throw openErr;

  let result: "opened" | "escalated" | null = null;
  if (!open) {
    const { error } = await admin.from("issues").insert({
      device_id: node.device_id,
      user_id: device.user_id, // explicit: auth.uid() is null under service role
      title,
      description: `Sensor node ${node.id} reported ${t.toFixed(1)} °C in ${device.name}. ` +
        `Thresholds: warning ${WARN_C} °C, critical ${CRIT_C} °C. ` +
        `Possible hot spot (mould/insect activity) – inspect and aerate.`,
      severity: sev,
      status: "open",
      sensor_key: "temperature", // UI sensor key (store.jsx SENSOR_META)
      trigger_value: t,
      symptoms: { source: "esp32", node_id: node.id, warn_c: WARN_C, crit_c: CRIT_C },
    });
    if (error) throw error;
    result = "opened";
  } else if (open.severity !== "critical" && sev === "critical") {
    const { error } = await admin.from("issues")
      .update({ severity: "critical", trigger_value: t, title }).eq("id", open.id);
    if (error) throw error;
    result = "escalated";
  }

  const target = sev === "critical" ? "broken" : "warning";
  const cur = device.status as string;
  if (cur in STATUS_RANK && STATUS_RANK[target] > STATUS_RANK[cur]) {
    const { error } = await admin.from("devices").update({ status: target }).eq("id", device.id);
    if (error) throw error;
  }
  return result;
}

Deno.serve(handle(async (req) => {
  const token = req.headers.get("x-node-token") ?? bearer(req);
  if (!token) throw new HttpError(401, "Missing sensor node token");

  const admin = adminClient();
  const { data: node } = await admin.from("sensor_nodes").select("id, device_id")
    .eq("token_hash", await sha256Hex(token)).maybeSingle();
  if (!node) throw new HttpError(401, "Unknown sensor node token");

  const body = await readBody<Reading & { readings?: Reading[] }>(req);
  const list = (Array.isArray(body.readings) ? body.readings : [body]).slice(0, 500);
  const rows = list.map((r) => ({
    node_id: node.id,
    device_id: node.device_id,
    ts: r.ts && !Number.isNaN(Date.parse(r.ts)) ? new Date(r.ts).toISOString() : new Date().toISOString(),
    temp_c: num(r.temp_c),
    vib_rms: num(r.vib_rms),
    vib_peak: num(r.vib_peak),
    vib_dom_freq: num(r.vib_dom_freq),
    extra: r.extra && typeof r.extra === "object" ? r.extra : {},
  })).filter((r) => r.temp_c !== null || r.vib_rms !== null || r.vib_peak !== null || Object.keys(r.extra).length);

  if (!rows.length) throw new HttpError(400, "No sensor values in body");
  const { error } = await admin.from("sensor_readings").insert(rows);
  if (error) throw error;
  await admin.from("sensor_nodes").update({ last_seen: new Date().toISOString() }).eq("id", node.id);

  let alert: "opened" | "escalated" | null = null;
  try {
    alert = await evaluateTempAlert(admin, node, rows);
  } catch (e) {
    console.error("temp alert evaluation failed", e);
  }
  return json({ ok: true, inserted: rows.length, alert });
}));
