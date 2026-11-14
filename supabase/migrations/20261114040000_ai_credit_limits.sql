-- Applied to project nswbhbozkgdojpcwynvw on 2026-11-14 (migration "ai_credit_limits").
-- Accounts registered before the limit (the 3 confirmed accounts): unlimited. Every other account:
-- 1 manual lookup (docs), 1 AI answer (ai), 1 parts search (parts). Enforced in the Edge Functions
-- diagnose / scrape-docs / scrape-parts via claim_ai_credit() (service role only); my_ai_credits() for the website.
create table if not exists private.unlimited_ai_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);
insert into private.unlimited_ai_users (user_id, note)
select id, 'registered before credit limits (2026-11-14)' from auth.users
 where email_confirmed_at is not null and created_at < '2026-11-14 00:00:00+00'
on conflict do nothing;
-- To make another account unlimited:
--   insert into private.unlimited_ai_users (user_id, note) select id, 'team' from auth.users where email = '...';

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('docs', 'ai', 'parts')),
  used int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
drop policy if exists ai_usage_select_own on public.ai_usage;
create policy ai_usage_select_own on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

-- Credits per kind for limited accounts (change here to give new accounts more)
create or replace function private.ai_credit_limit(p_kind text) returns int
language sql immutable set search_path = '' as $$ select 1 $$;

create or replace function public.claim_ai_credit(p_user uuid, p_kind text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_used int;
begin
  if p_kind not in ('docs', 'ai', 'parts') then raise exception 'unknown credit kind %', p_kind; end if;
  if exists (select 1 from private.unlimited_ai_users u where u.user_id = p_user) then return true; end if;
  insert into public.ai_usage as a (user_id, kind, used) values (p_user, p_kind, 1)
  on conflict (user_id, kind) do update set used = a.used + 1, updated_at = now()
   where a.used < private.ai_credit_limit(p_kind)
  returning used into v_used;
  return v_used is not null;
end $$;

create or replace function public.refund_ai_credit(p_user uuid, p_kind text)
returns void language sql security definer set search_path = '' as $$
  update public.ai_usage set used = greatest(used - 1, 0), updated_at = now() where user_id = p_user and kind = p_kind;
$$;

revoke all on function public.claim_ai_credit(uuid, text) from public, anon, authenticated;
revoke all on function public.refund_ai_credit(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_ai_credit(uuid, text) to service_role;
grant execute on function public.refund_ai_credit(uuid, text) to service_role;

create or replace function public.my_ai_credits()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'unlimited', exists (select 1 from private.unlimited_ai_users u where u.user_id = (select auth.uid())),
    'credits', jsonb_build_object(
      'docs',  jsonb_build_object('limit', private.ai_credit_limit('docs'),
                 'used', coalesce((select used from public.ai_usage where user_id = (select auth.uid()) and kind = 'docs'), 0)),
      'ai',    jsonb_build_object('limit', private.ai_credit_limit('ai'),
                 'used', coalesce((select used from public.ai_usage where user_id = (select auth.uid()) and kind = 'ai'), 0)),
      'parts', jsonb_build_object('limit', private.ai_credit_limit('parts'),
                 'used', coalesce((select used from public.ai_usage where user_id = (select auth.uid()) and kind = 'parts'), 0))));
$$;
revoke all on function public.my_ai_credits() from public, anon;
grant execute on function public.my_ai_credits() to authenticated;
