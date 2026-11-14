-- Applied to project nswbhbozkgdojpcwynvw on 2026-11-14 (migration "silo_alert_emails_poc").
-- PoC: e-mail the owner when a sensor alert opens or escalates.
-- Restricted to grain silos of allow-listed accounts (tomaspivoras06@gmail.com).
-- Flow: issues INSERT / UPDATE OF severity -> trigger issues_alert_email -> pg_net POST
--       -> Edge Function send-alert-email -> claim_alert_email() (secret, scope, dedupe) -> Resend.
create extension if not exists pg_net with schema extensions;

alter table public.devices add column if not exists email_alerts boolean not null default false;

create table if not exists private.alert_email_allowlist (email text primary key);
insert into private.alert_email_allowlist(email) values ('tomaspivoras06@gmail.com') on conflict do nothing;

-- Guard: email_alerts can only be on for an allow-listed owner's grain silo
create or replace function private.devices_email_alerts_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ok boolean;
begin
  if not new.email_alerts then return new; end if;
  ok := (coalesce(new.category, '') || ' ' || coalesce(new.name, '')) ~* '(silo|grain|sailo|grūd)'
        and exists (select 1 from auth.users u join private.alert_email_allowlist a on lower(a.email) = lower(u.email)
                    where u.id = new.user_id);
  if ok then return new; end if;
  if tg_op = 'UPDATE' and old.email_alerts then
    new.email_alerts := false;  -- renamed / moved away from the PoC scope: switch off quietly
    return new;
  end if;
  raise exception 'Email alerts are a proof of concept: only grain silos of allow-listed accounts'
    using errcode = 'check_violation';
end $$;

drop trigger if exists devices_email_alerts_guard on public.devices;
create trigger devices_email_alerts_guard
  before insert or update of email_alerts, name, category, user_id on public.devices
  for each row execute function private.devices_email_alerts_guard();

-- Log of alert e-mails (one per issue + severity => no duplicates, escalation sends a second one)
create table if not exists public.alert_emails (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  severity text not null,
  recipient text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  error text,
  provider_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (issue_id, severity)
);
create index if not exists alert_emails_device_created_idx on public.alert_emails (device_id, created_at desc);
create index if not exists alert_emails_user_idx on public.alert_emails (user_id);
alter table public.alert_emails enable row level security;
revoke all on public.alert_emails from anon, authenticated;
grant select on public.alert_emails to authenticated;
create policy alert_emails_select_own on public.alert_emails
  for select to authenticated using (user_id = (select auth.uid()));
alter publication supabase_realtime add table public.alert_emails;

-- Shared secret between the DB trigger and the send-alert-email Edge Function
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'alert_email_webhook_secret',
                           'pg_net -> send-alert-email shared secret');

-- Trigger: sensor alert (high/critical) opened or escalated on a device with email_alerts -> call Edge Function
create or replace function private.queue_alert_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_secret text;
begin
  if new.sensor_key is null or new.severity not in ('high', 'critical') or new.status in ('resolved', 'closed') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.severity is not distinct from new.severity then return new; end if;
  if not exists (select 1 from public.devices d where d.id = new.device_id and d.email_alerts) then return new; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'alert_email_webhook_secret';
  perform net.http_post(
    url := 'https://nswbhbozkgdojpcwynvw.supabase.co/functions/v1/send-alert-email',
    body := jsonb_build_object('issue_id', new.id, 'severity', new.severity),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    timeout_milliseconds := 15000);
  return new;
exception when others then
  raise warning 'queue_alert_email failed: %', sqlerrm;  -- never block the alert itself
  return new;
end $$;

drop trigger if exists issues_alert_email on public.issues;
create trigger issues_alert_email
  after insert or update of severity on public.issues
  for each row execute function private.queue_alert_email();

-- Called by the Edge Function (service role only): checks the secret and scope, claims the e-mail once.
create or replace function public.claim_alert_email(p_secret text, p_issue_id uuid, p_severity text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ok boolean; r record; v_id uuid;
begin
  select (decrypted_secret = p_secret) into v_ok from vault.decrypted_secrets where name = 'alert_email_webhook_secret';
  if not coalesce(v_ok, false) then raise exception 'bad secret' using errcode = '28000'; end if;

  select i.id, i.title, i.description, i.severity, i.trigger_value, i.sensor_key, i.created_at,
         d.id as device_id, d.name as device_name, d.category, d.location, d.user_id, u.email
    into r
    from public.issues i
    join public.devices d on d.id = i.device_id
    join auth.users u on u.id = d.user_id
    join private.alert_email_allowlist a on lower(a.email) = lower(u.email)
   where i.id = p_issue_id and i.severity = p_severity and d.email_alerts
     and i.status not in ('resolved', 'closed');
  if not found then return null; end if;

  insert into public.alert_emails (issue_id, device_id, user_id, severity, recipient)
  values (r.id, r.device_id, r.user_id, r.severity, r.email)
  on conflict (issue_id, severity) do nothing
  returning id into v_id;
  if v_id is null then return null; end if;

  return jsonb_build_object('email_id', v_id, 'recipient', r.email, 'issue_id', r.id, 'title', r.title,
    'description', r.description, 'severity', r.severity, 'value', r.trigger_value, 'sensor_key', r.sensor_key,
    'created_at', r.created_at, 'device_id', r.device_id, 'device_name', r.device_name,
    'category', r.category, 'location', r.location);
end $$;
revoke all on function public.claim_alert_email(text, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_alert_email(text, uuid, text) to service_role;

-- PoC scope: switch e-mail alerts on for the existing silo of the allow-listed account
update public.devices d set email_alerts = true
  from auth.users u
 where u.id = d.user_id and lower(u.email) = 'tomaspivoras06@gmail.com'
   and (coalesce(d.category, '') || ' ' || coalesce(d.name, '')) ~* '(silo|grain|sailo|grūd)';
