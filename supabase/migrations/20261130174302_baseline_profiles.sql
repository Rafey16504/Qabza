-- Baseline: private schema, PostGIS + pgTAP, and player profiles created on signup.

-- Helper and trigger functions live here; it is not in config api.schemas, so the Data API never exposes it.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
-- Functions are executable by PUBLIC by default; in private, every caller must be granted explicitly.
alter default privileges in schema private revoke execute on functions from public;

create extension if not exists postgis with schema extensions;
create extension if not exists pgtap with schema extensions;

-- One row per player. Display name is set during onboarding, so it starts null.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Player profile, one per auth user; created by private.handle_new_user().';

alter table public.profiles enable row level security;

-- Supabase's default privileges grant everything to anon/authenticated; take that back and grant columns explicitly.
-- Rows are inserted by the signup trigger and removed by the auth.users cascade, never by clients.
revoke all on table public.profiles from anon, authenticated;
grant select (id, display_name, created_at) on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

create policy "profiles: owner can read"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: owner can update"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Signup trigger. Security invoker: it runs as the auth server's role (supabase_auth_admin), which gets only
-- the narrow grants below instead of a security definer function that would bypass RLS.
create function private.handle_new_user()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;
grant execute on function private.handle_new_user() to supabase_auth_admin;
grant insert (id) on table public.profiles to supabase_auth_admin;

create policy "profiles: auth server creates on signup"
  on public.profiles for insert
  to supabase_auth_admin
  with check (true);

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
