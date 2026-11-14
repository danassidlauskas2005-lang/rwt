// POST /functions/v1/send-alert-email   (called only by the DB trigger issues_alert_email via pg_net)
// headers: x-webhook-secret: <vault secret alert_email_webhook_secret>
// body: { issue_id, severity }
// PoC: e-mails the owner when a sensor alert on a grain silo opens (high) or escalates (critical).
// Scope (silo + allow-listed account), dedupe (one e-mail per issue + severity) and the secret check
// all live in the DB function claim_alert_email. E-mail provider: Resend (key in Vault 'resend_api_key',
// read via RPC get_resend_api_key; Edge Function secret RESEND_API_KEY overrides it if set).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { adminClient, handle, HttpError, json, readBody } from "../_shared/util.ts";

type Claim = {
  email_id: string; recipient: string; issue_id: string; title: string | null; description: string | null;
  severity: string; value: number | null; sensor_key: string | null; created_at: string;
  device_id: string; device_name: string; category: string | null; location: string | null;
};

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const UNIT: Record<string, string> = { temperature: "°C", vibration: "mm/s" };

function buildEmail(c: Claim) {
  const critical = c.severity === "critical";
  const level = critical ? "CRITICAL" : "WARNING";
  const unit = UNIT[c.sensor_key ?? ""] ?? "";
  const reading = c.value != null ? `${Number(c.value).toFixed(1)} ${unit}`.trim() : "out of range";
  const appUrl = (Deno.env.get("APP_URL") ?? "http://localhost:5173").replace(/\/$/, "");
  const link = `${appUrl}/app/machines/${c.device_id}`;
  const when = new Date(c.created_at).toLocaleString("lt-LT", { timeZone: "Europe/Vilnius" });
  const color = critical ? "#b91c1c" : "#b45309";

  const subject = `[Rwt] ${level}: ${c.device_name} – ${reading}`;
  const text = [
    `${level}: ${c.device_name} reading out of the ordinary.`,
    `Reading: ${reading}`,
    c.title ? `Alert: ${c.title}` : "",
    c.location ? `Location: ${c.location}` : "",
    `Time: ${when} (Vilnius)`,
    c.description ?? "",
    `Open in Rwt: ${link}`,
  ].filter(Boolean).join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:${color};color:#fff;padding:16px 24px;font-size:13px;font-weight:bold;letter-spacing:.06em">${level} ALERT</td></tr>
<tr><td style="padding:24px">
<p style="margin:0 0 4px;font-size:20px;font-weight:bold">${esc(c.device_name)}</p>
<p style="margin:0 0 20px;color:#78716c;font-size:14px">${esc(c.category ?? "")}${c.location ? " · " + esc(c.location) : ""}</p>
<p style="margin:0;color:#78716c;font-size:13px">Reading</p>
<p style="margin:0 0 16px;font-size:32px;font-weight:bold;color:${color}">${esc(reading)}</p>
${c.title ? `<p style="margin:0 0 8px;font-size:15px;font-weight:bold">${esc(c.title)}</p>` : ""}
${c.description ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.5">${esc(c.description)}</p>` : ""}
<p style="margin:0 0 24px;color:#78716c;font-size:13px">${esc(when)} (Vilnius time)</p>
<a href="${esc(link)}" style="display:inline-block;background:#1c1917;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;font-weight:bold">Open in Rwt</a>
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #e7e5e4;color:#a8a29e;font-size:12px">Sent once per alert level. Turn email alerts off on the machine page in Rwt.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

Deno.serve(handle(async (req) => {
  const secret = req.headers.get("x-webhook-secret");
  if (!secret) throw new HttpError(401, "Missing webhook secret");
  const body = await readBody<{ issue_id?: string; severity?: string }>(req);
  if (!body.issue_id || !body.severity) throw new HttpError(400, "issue_id and severity required");

  const admin = adminClient();
  const { data: claim, error } = await admin.rpc("claim_alert_email", {
    p_secret: secret, p_issue_id: body.issue_id, p_severity: body.severity,
  });
  if (error) {
    if (error.code === "28000") throw new HttpError(401, "Bad webhook secret");
    throw error;
  }
  // null = out of PoC scope, alert already closed, or this e-mail was already sent
  if (!claim) return json({ ok: true, sent: false, reason: "not eligible or already sent" });

  const c = claim as Claim;
  const finish = (patch: Record<string, unknown>) => admin.from("alert_emails").update(patch).eq("id", c.email_id);

  // Resend key: Edge Function secret RESEND_API_KEY, else Vault secret 'resend_api_key'
  let key = Deno.env.get("RESEND_API_KEY") ?? null;
  if (!key) {
    const { data } = await admin.rpc("get_resend_api_key", { p_secret: secret });
    key = (data as string | null) ?? null;
  }
  if (!key) {
    await finish({ status: "failed", error: "Resend API key is not set (RESEND_API_KEY or Vault resend_api_key)" });
    throw new HttpError(500, "Resend API key is not set");
  }

  const { subject, text, html } = buildEmail(c);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("ALERT_EMAIL_FROM") ?? "Rwt alerts <onboarding@resend.dev>",
      to: [c.recipient],
      subject,
      text,
      html,
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = `Resend ${res.status}: ${out?.message ?? JSON.stringify(out).slice(0, 300)}`;
    await finish({ status: "failed", error: msg });
    throw new HttpError(502, msg);
  }
  await finish({ status: "sent", sent_at: new Date().toISOString(), provider_id: out?.id ?? null, error: null });
  return json({ ok: true, sent: true, id: out?.id ?? null });
}));
