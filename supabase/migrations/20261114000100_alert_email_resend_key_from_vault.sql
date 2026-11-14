-- Applied to project nswbhbozkgdojpcwynvw on 2026-11-14 (migration "alert_email_resend_key_from_vault").
-- Resend key lives in Vault (secret 'resend_api_key', created separately, value not in git);
-- only send-alert-email can read it, and only with the webhook secret. Env RESEND_API_KEY overrides it.
create or replace function public.get_resend_api_key(p_secret text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_ok boolean; v_key text;
begin
  select (decrypted_secret = p_secret) into v_ok from vault.decrypted_secrets where name = 'alert_email_webhook_secret';
  if not coalesce(v_ok, false) then raise exception 'bad secret' using errcode = '28000'; end if;
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  return v_key;
end $$;
revoke all on function public.get_resend_api_key(text) from public, anon, authenticated;
grant execute on function public.get_resend_api_key(text) to service_role;

-- To set or rotate the key (run in SQL editor, never commit the value):
--   select vault.create_secret('<re_...>', 'resend_api_key', 'Resend API key for silo alert emails');
--   select vault.update_secret((select id from vault.secrets where name = 'resend_api_key'), '<new re_...>');
