-- Run once in the Supabase SQL editor. Read by .github/workflows/supabase-keepalive.yml.
create table if not exists public.keepalive (id int primary key);

insert into public.keepalive (id) values (1) on conflict (id) do nothing;

alter table public.keepalive enable row level security;

drop policy if exists "anon can read keepalive" on public.keepalive;
create policy "anon can read keepalive"
  on public.keepalive
  for select
  to anon
  using (true);

grant select on public.keepalive to anon;
