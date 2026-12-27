-- 1) Neeche YOUR-EMAIL@gmail.com ki jagah apna Google email likhein. 2) SQL Editor mein Run karein.
create table if not exists public.tz_visits (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  event text, path text, user_id uuid, email text, phone text, name text,
  ip text, city text, country text, device text
);
alter table public.tz_visits enable row level security;
revoke all on public.tz_visits from anon, authenticated;
grant select on public.tz_visits to authenticated;
grant insert on public.tz_visits to service_role;
drop policy if exists "owner reads" on public.tz_visits;
create policy "owner reads" on public.tz_visits for select to authenticated
  using ((auth.jwt() ->> 'email') = 'YOUR-EMAIL@gmail.com');
