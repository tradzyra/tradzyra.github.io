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

create table if not exists public.tz_paper_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{"cash":10000,"holdings":{},"trades":[],"journal":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.tz_paper_accounts enable row level security;
grant select, insert, update on public.tz_paper_accounts to authenticated;

drop policy if exists "Users read their paper account" on public.tz_paper_accounts;
create policy "Users read their paper account" on public.tz_paper_accounts
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users create their paper account" on public.tz_paper_accounts;
create policy "Users create their paper account" on public.tz_paper_accounts
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users update their paper account" on public.tz_paper_accounts;
create policy "Users update their paper account" on public.tz_paper_accounts
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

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

-- To grant owner access, first identify the exact account (email or phone):
-- select id, email, phone from auth.users where email = 'YOUR_ADMIN_EMAIL' or phone = '+919876543210';
-- Then use the exact UUID returned above:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where id = 'YOUR_AUTH_USER_UUID';
-- Sign out and sign in again so the new JWT contains app_metadata.role = admin.

create table if not exists public.tz_site_settings (
  key text primary key check (key ~ '^[a-z0-9_-]{1,80}
-- Authenticated users can execute the quota function; direct table access is blocked.
create table if not exists public.tz_ai_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0
);
alter table public.tz_ai_usage enable row level security;
revoke all on public.tz_ai_usage from anon, authenticated;
grant all on public.tz_ai_usage to service_role;

create or replace function public.consume_tz_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  request_user uuid := auth.uid();
  allowed boolean;
begin
  if request_user is null then
    return false;
  end if;

  insert into public.tz_ai_usage (user_id, window_started_at, request_count)
  values (request_user, now(), 1)
  on conflict (user_id) do update
    set window_started_at = case
          when public.tz_ai_usage.window_started_at < now() - interval '1 hour'
          then now() else public.tz_ai_usage.window_started_at end,
        request_count = case
          when public.tz_ai_usage.window_started_at < now() - interval '1 hour'
          then 1 else least(public.tz_ai_usage.request_count + 1, 11) end;

  select request_count <= 10
    into allowed
    from public.tz_ai_usage
    where user_id = request_user;

  return coalesce(allowed, false);
end;
$$;

revoke all on function public.consume_tz_ai_quota() from public, anon;
grant execute on function public.consume_tz_ai_quota() to authenticated;
),
  value jsonb not null default '{"enabled":true}'::jsonb check (coalesce(jsonb_typeof(value -> 'enabled') = 'boolean', false)),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.tz_site_settings enable row level security;
grant select on public.tz_site_settings to anon, authenticated;
grant insert, update, delete on public.tz_site_settings to authenticated;

drop policy if exists "Public read site settings" on public.tz_site_settings;
create policy "Public read site settings" on public.tz_site_settings
  for select to anon, authenticated using (true);

drop policy if exists "Admins insert site settings" on public.tz_site_settings;
create policy "Admins insert site settings" on public.tz_site_settings
  for insert to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and updated_by = auth.uid());

drop policy if exists "Admins update site settings" on public.tz_site_settings;
create policy "Admins update site settings" on public.tz_site_settings
  for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and updated_by = auth.uid());

drop policy if exists "Admins delete site settings" on public.tz_site_settings;
create policy "Admins delete site settings" on public.tz_site_settings
  for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Server-side hourly quota for the AI Research endpoint.
-- Authenticated users can execute the quota function; direct table access is blocked.
create table if not exists public.tz_ai_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0
);
alter table public.tz_ai_usage enable row level security;
revoke all on public.tz_ai_usage from anon, authenticated;
grant all on public.tz_ai_usage to service_role;

create or replace function public.consume_tz_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  request_user uuid := auth.uid();
  allowed boolean;
begin
  if request_user is null then
    return false;
  end if;

  insert into public.tz_ai_usage (user_id, window_started_at, request_count)
  values (request_user, now(), 1)
  on conflict (user_id) do update
    set window_started_at = case
          when public.tz_ai_usage.window_started_at < now() - interval '1 hour'
          then now() else public.tz_ai_usage.window_started_at end,
        request_count = case
          when public.tz_ai_usage.window_started_at < now() - interval '1 hour'
          then 1 else least(public.tz_ai_usage.request_count + 1, 11) end;

  select request_count <= 10
    into allowed
    from public.tz_ai_usage
    where user_id = request_user;

  return coalesce(allowed, false);
end;
$$;

revoke all on function public.consume_tz_ai_quota() from public, anon;
grant execute on function public.consume_tz_ai_quota() to authenticated;
