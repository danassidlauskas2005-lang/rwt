-- Applied to project nswbhbozkgdojpcwynvw on 2026-11-14 (migration "silo_structure_and_fan").
-- Silo structure + aeration fan for "Grain silo 1" (tomaspivoras06@gmail.com).
--   device_components: the parts a machine is built from (silo body, roof vent, aeration floor, temperature
--   probe, aeration fan). A fan is controllable: desired_on (what Rwt asks for), reported_on/rpm (what the
--   ESP32 module confirms), auto_mode (ingest-sensor switches it on at >= auto_on_c, off at <= auto_off_c),
--   fault (fan not running: detected by ingest-sensor or reported by the user).
--   The ESP32 reads desired_on from the ingest-sensor response and reports extra.fan_on / extra.fan_rpm.
-- Also: get_ai_context includes components (AI can suggest running the fan / fixing it),
--       claim_alert_email retries an e-mail whose earlier attempt failed.

create table if not exists public.device_components (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.devices(id) on delete cascade,
  kind text not null check (kind in ('silo_body', 'roof_vent', 'aeration_floor', 'temp_probe', 'fan')),
  name text not null,
  specs jsonb not null default '{}'::jsonb,
  sort_order int not null default 0,
  -- control (fan only)
  controllable boolean not null default false,
  desired_on boolean not null default false,
  desired_by text check (desired_by in ('user', 'auto', 'ai')),
  desired_at timestamptz,
  reported_on boolean,
  reported_rpm real,
  reported_at timestamptz,
  auto_mode boolean not null default false,
  auto_on_c real not null default 20,
  auto_off_c real not null default 18,
  fault text,
  fault_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (auto_off_c < auto_on_c)
);
create index if not exists device_components_device_idx on public.device_components (device_id, sort_order);

alter table public.device_components enable row level security;
revoke all on public.device_components from anon, authenticated;
grant select on public.device_components to authenticated;
-- users may only steer the fan; reported_* is written by ingest-sensor (service role)
grant update (desired_on, desired_by, desired_at, auto_mode, fault, fault_at) on public.device_components to authenticated;

drop policy if exists device_components_select_own on public.device_components;
create policy device_components_select_own on public.device_components
  for select to authenticated using (private.owns_device(device_id));
drop policy if exists device_components_update_own on public.device_components;
create policy device_components_update_own on public.device_components
  for update to authenticated using (private.owns_device(device_id) and controllable)
  with check (private.owns_device(device_id) and controllable);

create or replace function private.device_components_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.desired_on is distinct from old.desired_on then new.desired_at := now(); end if;
  return new;
end $$;
drop trigger if exists device_components_touch on public.device_components;
create trigger device_components_touch before update on public.device_components
  for each row execute function private.device_components_touch();

do $$ begin
  alter publication supabase_realtime add table public.device_components;
exception when duplicate_object then null; end $$;

-- Structure of "Grain silo 1" (only if it has no components yet)
insert into public.device_components (device_id, kind, name, specs, sort_order, controllable, auto_mode)
select d.id, c.kind, c.name, c.specs::jsonb, c.ord, c.kind = 'fan', c.kind = 'fan'
  from public.devices d
  join auth.users u on u.id = d.user_id
  cross join (values
    ('silo_body', 'Silo bin', '{"role":"Stores the grain. Hot spots form where moisture or insects are active."}', 1),
    ('roof_vent', 'Roof vent', '{"role":"Lets the warm, moist air pushed up by the fan leave the bin. Must be open while the fan runs."}', 2),
    ('temp_probe', 'ESP32 temperature probe', '{"role":"DS18B20 cable in the grain, reports every change >= 0.5 °C and every 60 s.","node":"ESP32 silo temp #1"}', 3),
    ('aeration_floor', 'Perforated aeration floor', '{"role":"Plenum under the grain; spreads the fan air evenly up through the grain."}', 4),
    ('fan', 'Aeration fan', '{"role":"Blows ambient air through the aeration floor up through the grain to cool hot spots.","control":"ESP32 relay (on/off), confirms fan_on / fan_rpm"}', 5)
  ) as c(kind, name, specs, ord)
 where lower(u.email) = 'tomaspivoras06@gmail.com'
   and d.name = 'Grain silo 1'
   and not exists (select 1 from public.device_components x where x.device_id = d.id);

-- AI context: + components (fan state, auto mode, fault)
create or replace function public.get_ai_context(p_device_id uuid, p_issue_id uuid default null::uuid, p_history_limit integer default 10)
 returns jsonb
 language sql
 stable
 set search_path to ''
as $function$
  select jsonb_build_object(
    'device', (select to_jsonb(d) - 'user_id' from public.devices d where d.id = p_device_id),
    'model',  (select to_jsonb(m) from public.device_models m
               join public.devices d on d.device_model_id = m.id where d.id = p_device_id),
    'current_issue', (select to_jsonb(i) - 'user_id' from public.issues i where i.id = p_issue_id),
    'conversation', coalesce((
        select jsonb_agg(jsonb_build_object('role', x.role, 'content', x.content) order by x.created_at)
        from (select role, content, created_at from public.ai_messages
              where issue_id = p_issue_id and status = 'complete' and role in ('user','assistant')
              order by created_at desc limit 40) x), '[]'::jsonb),
    'past_issues', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'title', i.title, 'description', i.description, 'status', i.status,
                 'created_at', i.created_at,
                 'repairs', (select coalesce(jsonb_agg(jsonb_build_object(
                     'action', r.action_taken, 'outcome', r.outcome, 'ai_helpful', r.ai_helpful,
                     'performed_at', r.performed_at)), '[]'::jsonb)
                   from public.repairs r where r.issue_id = i.id))
               order by i.created_at desc)
        from (select * from public.issues
              where device_id = p_device_id and (p_issue_id is null or id <> p_issue_id)
              order by created_at desc limit p_history_limit) i), '[]'::jsonb),
    'maintenance_log', coalesce((
        select jsonb_agg(jsonb_build_object('kind', r.kind, 'action', r.action_taken,
               'outcome', r.outcome, 'performed_at', r.performed_at) order by r.performed_at desc)
        from (select * from public.repairs where device_id = p_device_id and issue_id is null
              order by performed_at desc limit p_history_limit) r), '[]'::jsonb),
    'sensors', (
        select case when count(*) = 0 then null else jsonb_build_object(
          'window_hours', 24, 'samples', count(*),
          'temp_c', jsonb_build_object('avg', round(avg(temp_c)::numeric,2), 'max', max(temp_c), 'min', min(temp_c)),
          'vib_rms', jsonb_build_object('avg', round(avg(vib_rms)::numeric,4), 'max', max(vib_rms)),
          'vib_peak_max', max(vib_peak),
          'last_reading_at', max(ts)) end
        from public.sensor_readings s
        where s.device_id = p_device_id and s.ts > now() - interval '24 hours'),
    'components', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'kind', c.kind, 'name', c.name, 'specs', c.specs,
                 'control', case when c.controllable then jsonb_build_object(
                   'commanded_on', c.desired_on, 'commanded_by', c.desired_by, 'commanded_at', c.desired_at,
                   'confirmed_running', c.reported_on, 'rpm', c.reported_rpm, 'confirmed_at', c.reported_at,
                   'auto_mode', c.auto_mode, 'auto_on_c', c.auto_on_c, 'auto_off_c', c.auto_off_c,
                   'fault', c.fault, 'fault_at', c.fault_at) end)
               order by c.sort_order)
        from public.device_components c where c.device_id = p_device_id), '[]'::jsonb)
  );
$function$;

-- Alert e-mails: an attempt that failed (e.g. Resend error) may be claimed again by the next trigger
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
  on conflict (issue_id, severity) do update
     set status = 'pending', error = null, created_at = now()
   where public.alert_emails.status = 'failed'
  returning id into v_id;
  if v_id is null then return null; end if;

  return jsonb_build_object('email_id', v_id, 'recipient', r.email, 'issue_id', r.id, 'title', r.title,
    'description', r.description, 'severity', r.severity, 'value', r.trigger_value, 'sensor_key', r.sensor_key,
    'created_at', r.created_at, 'device_id', r.device_id, 'device_name', r.device_name,
    'category', r.category, 'location', r.location);
end $$;
revoke all on function public.claim_alert_email(text, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_alert_email(text, uuid, text) to service_role;
