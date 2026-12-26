-- TradZyra platform data foundation
-- Run this in the Supabase SQL Editor after reviewing it.
-- Admin access is controlled by the server-managed app_metadata.role claim.
-- Never set this claim from browser code or user_metadata.

create extension if not exists pgcrypto;

create table if not exists public.tz_watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9:._-]{1,40}$'),
  label text,
  created_at timestamptz not null default now(),
  unique (user_id, symbol)
);

alter table public.tz_watchlists enable row level security;
grant select, insert, update, delete on public.tz_watchlists to authenticated;

drop policy if exists "Users read their watchlist" on public.tz_watchlists;
create policy "Users read their watchlist" on public.tz_watchlists
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users add to their watchlist" on public.tz_watchlists;
create policy "Users add to their watchlist" on public.tz_watchlists
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users update their watchlist" on public.tz_watchlists;
create policy "Users update their watchlist" on public.tz_watchlists
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete from their watchlist" on public.tz_watchlists;
create policy "Users delete from their watchlist" on public.tz_watchlists
  for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.tz_content (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,80}$'),
  title text not null,
  body text not null default '',
  published boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.tz_content enable row level security;
grant select on public.tz_content to anon, authenticated;
grant insert, update, delete on public.tz_content to authenticated;

drop policy if exists "Public read published content" on public.tz_content;
create policy "Public read published content" on public.tz_content
  for select to anon, authenticated using (published = true);

drop policy if exists "Admins read all content" on public.tz_content;
create policy "Admins read all content" on public.tz_content
  for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins insert content" on public.tz_content;
create policy "Admins insert content" on public.tz_content
  for insert to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and updated_by = auth.uid());

drop policy if exists "Admins update content" on public.tz_content;
create policy "Admins update content" on public.tz_content
  for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and updated_by = auth.uid());

drop policy if exists "Admins delete content" on public.tz_content;
create policy "Admins delete content" on public.tz_content
  for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- To grant owner access, first find the exact account:
-- select id, email from auth.users where email = 'YOUR_ADMIN_EMAIL';
-- Then set the server-managed role for that exact email:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'YOUR_ADMIN_EMAIL';
-- Sign out and sign in again so the new JWT contains app_metadata.role = admin.
