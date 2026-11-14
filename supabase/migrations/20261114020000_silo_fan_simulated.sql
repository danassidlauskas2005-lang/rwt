-- Applied to project nswbhbozkgdojpcwynvw on 2026-11-14 (migration "silo_fan_simulated").
-- The silo aeration fan is a website visualisation only (no hardware). device_components.simulated = true:
-- the fan counts as running while it is switched on (and has no fault). get_ai_context reports `running`
-- (= commanded_on for a simulated fan, = module confirmation for a real one) and `simulated`.
alter table public.device_components add column if not exists simulated boolean not null default false;

update public.device_components
   set simulated = true,
       specs = jsonb_build_object('role', 'Blows ambient air through the aeration floor up through the grain to cool hot spots.',
                                  'control', 'Simulated in Rwt (no hardware): shown running while switched on.')
 where kind = 'fan'
   and device_id = (select d.id from public.devices d join auth.users u on u.id = d.user_id
                     where lower(u.email) = 'tomaspivoras06@gmail.com' and d.name = 'Grain silo 1');

-- get_ai_context: + simulated, running (replaces confirmed_running)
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
                   'simulated', c.simulated,
                   'commanded_on', c.desired_on, 'commanded_by', c.desired_by, 'commanded_at', c.desired_at,
                   'running', case when c.simulated then c.desired_on and c.fault is null else c.reported_on end,
                   'rpm', c.reported_rpm, 'confirmed_at', c.reported_at,
                   'auto_mode', c.auto_mode, 'auto_on_c', c.auto_on_c, 'auto_off_c', c.auto_off_c,
                   'fault', c.fault, 'fault_at', c.fault_at) end)
               order by c.sort_order)
        from public.device_components c where c.device_id = p_device_id), '[]'::jsonb)
  );
$function$;

