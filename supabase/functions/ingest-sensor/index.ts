// POST /functions/v1/ingest-sensor   (no user login; authenticated by the sensor node token)
// headers: x-node-token: <token from create_sensor_node RPC>   (or Authorization: Bearer <token>)
// body: { temp_c?, vib_rms?, vib_peak?, vib_dom_freq?, extra?, ts? }  or  { readings: [ ...same... ] }
//   extra.fan_on (bool) / extra.fan_rpm (number): optional, the module confirms the aeration fan state.
// Server-side alerting (grain silo): temp_c >= WARN_C -> issue severity 'high', >= CRIT_C -> 'critical'.
// One open temp issue per device (escalates, never duplicates). Never auto-resolves, never lowers device status.
// Aeration fan (device_components kind='fan'):
//   auto_mode: latest temp >= auto_on_c -> desired_on = true (by 'auto'); <= auto_off_c -> off (only if 'auto' turned it on)
//   fault 'not_running': commanded on for > FAN_GRACE_MS but the module reports it is not running
// Response: { ok, inserted, alert, fan: { on } | null }  -> the ESP32 switches its fan relay to fan.on
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { adminClient, bearer, handle, HttpError, json, readBody, sha256Hex } from "../_shared/util.ts";

type Reading = {
  temp_c?: number; vib_rms?: number; vib_peak?: number; vib_dom_freq?: number;
  extra?: Record<string, unknown>; ts?: string;
};
type Row = {
  node_id: string; device_id: string; ts: string; temp_c: number | null; vib_rms: number | null;
  vib_peak: number | null; vib_dom_freq: number | null; extra: Record<string, unknown>;
};

const WARN_C = 20.0;
const CRIT_C = 27.0;
const FAN_GRACE_MS = 90_000; // module reports at least every 60 s
const STATUS_RANK: Record<string, number> = { ok: 0, warning: 1, broken: 2 };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const latestOf = <T extends { ts: string }>(rows: T[]) =>
  rows.reduce((a, b) => (Date.parse(b.ts) > Date.parse(a.ts) ? b : a));

async function evaluateTempAlert(
  admin: SupabaseClient,
  node: { id: string; device_id: string },
  rows: Row[],
): Promise<"opened" | "escalated" | null> {
  const withTemp = rows.filter((r) => r.temp_c !== null);
  if (!withTemp.length) return null;
  const t = latestOf(withTemp).temp_c as number;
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

/** Auto mode, the module's confirmation and fault detection for the device's aeration fan. */
async function evaluateFan(admin: SupabaseClient, deviceId: string, rows: Row[]): Promise<{ on: boolean } | null> {
  const { data: fan, error } = await admin.from("device_components")
    .select("id, desired_on, desired_by, desired_at, auto_mode, auto_on_c, auto_off_c, fault")
    .eq("device_id", deviceId).eq("kind", "fan").eq("controllable", true)
    .order("sort_order").limit(1).maybeSingle();
  if (error) throw error;
  if (!fan) return null;

  const patch: Record<string, unknown> = {};
  let on = fan.desired_on as boolean;
  let onSince = Date.parse(fan.desired_at ?? "");

  // 1. auto mode (hysteresis: on at >= auto_on_c, off at <= auto_off_c; never switches off a fan a person started)
  const withTemp = rows.filter((r) => r.temp_c !== null);
  if (fan.auto_mode && withTemp.length) {
    const t = latestOf(withTemp).temp_c as number;
    if (!on && t >= fan.auto_on_c) {
      on = true;
      onSince = Date.now();
      Object.assign(patch, { desired_on: true, desired_by: "auto" });
    } else if (on && fan.desired_by === "auto" && t <= fan.auto_off_c) {
      on = false;
      Object.assign(patch, { desired_on: false, desired_by: "auto" });
    }
  }

  // 2. what the module says the fan is doing
  const withFan = rows.filter((r) => typeof r.extra.fan_on === "boolean" || num(r.extra.fan_rpm) !== null);
  if (withFan.length) {
    const r = latestOf(withFan);
    const rpm = num(r.extra.fan_rpm);
    const running = rpm !== null ? rpm > 0 : (r.extra.fan_on as boolean);
    Object.assign(patch, { reported_on: running, reported_rpm: rpm, reported_at: r.ts });

    // 3. fault: commanded on long enough, but not running. Cleared automatically once it runs.
    if (on && !running && Number.isFinite(onSince) && Date.now() - onSince > FAN_GRACE_MS && !fan.fault) {
      Object.assign(patch, { fault: "not_running", fault_at: new Date().toISOString() });
    } else if (running && fan.fault === "not_running") {
      Object.assign(patch, { fault: null, fault_at: null });
    }
  }

  if (Object.keys(patch).length) {
    const { error: upErr } = await admin.from("device_components").update(patch).eq("id", fan.id);
    if (upErr) throw upErr;
  }
  return { on };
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
  const rows: Row[] = list.map((r) => ({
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
  let fan: { on: boolean } | null = null;
  try {
    fan = await evaluateFan(admin, node.device_id, rows);
  } catch (e) {
    console.error("fan evaluation failed", e);
  }
  return json({ ok: true, inserted: rows.length, alert, fan });
}));
