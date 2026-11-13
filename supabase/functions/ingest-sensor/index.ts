// POST /functions/v1/ingest-sensor   (no user login; authenticated by the sensor node token)
// headers: x-node-token: <token from create_sensor_node RPC>   (or Authorization: Bearer <token>)
// body: { temp_c?, vib_rms?, vib_peak?, vib_dom_freq?, extra?, ts? }  or  { readings: [ ...same... ] }
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { adminClient, bearer, handle, HttpError, json, readBody, sha256Hex } from "../_shared/util.ts";

type Reading = {
  temp_c?: number; vib_rms?: number; vib_peak?: number; vib_dom_freq?: number;
  extra?: Record<string, unknown>; ts?: string;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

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
  return json({ ok: true, inserted: rows.length });
}));
