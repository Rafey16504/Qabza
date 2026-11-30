-- Account deletion: a signed-in player deletes their own auth user; their data goes with it via on delete cascade
-- (profiles now; every later player table must reference auth.users or profiles with on delete cascade too).

-- Security definer, stated reason: auth.users belongs to the auth server and clients have no privileges on it.
-- Granting authenticated delete on auth.users would be far broader, so instead this function takes no arguments
-- and can only ever delete the caller (auth.uid()). It lives in the unexposed private schema.
create function private.delete_current_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = caller;
end;
$$;

comment on function private.delete_current_user() is
  'Deletes the calling user from auth.users (cascades to their data). Only reachable through public.delete_account().';

revoke all on function private.delete_current_user() from public, anon, authenticated;
-- Usage on the schema lets authenticated resolve this one function; execute stays revoked by default for the rest.
grant usage on schema private to authenticated;
grant execute on function private.delete_current_user() to authenticated;

-- Thin Data API entry point: supabase.rpc('delete_account').
create function public.delete_account()
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.delete_current_user();
$$;

comment on function public.delete_account() is 'Deletes the signed-in player''s account and all their data.';

revoke all on function public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_account() to authenticated;
