-- Applied to project nswbhbozkgdojpcwynvw on 2026-11-14 (migration "parts_search_error").
alter table public.parts add column if not exists search_error text;
comment on column public.parts.search_error is 'Last shop-search failure shown in the UI (null when the last search ran).';
