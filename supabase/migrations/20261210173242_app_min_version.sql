-- Step 56: old builds must update. The server keeps the lowest app `version` each platform may run (and its store
-- link, empty until Qabza is in the stores). The app reads it on open and on every return to the foreground through
-- public.app_min_version, and shows a blocking "Update Qabza" screen when its own version is lower. The owner raises
-- the minimum by hand (scripts/set_min_app_version.py), never automatically on a new build.
-- upload_activity also refuses trails from a build under the minimum (the app sends its platform and version), so an
-- old build can't upload trails worked out by old rules. Builds from before this step send nothing and are let in.

create table private.app_min_versions (
  platform text primary key check (platform in ('android', 'ios')),
  min_version text not null default '0.0.0' check (min_version ~ '^\d{1,4}\.\d{1,4}\.\d{1,4}$'),
  -- Play Store / App Store page; '' = not in the store yet (Android closes the app, iOS shows text only).
  store_url text not null default '' check (store_url = '' or store_url ~ '^https://'),
  updated_at timestamptz not null default now()
);

comment on table private.app_min_versions is
  'Lowest app version each platform may run, and its store link. Set by hand with scripts/set_min_app_version.py.';

alter table private.app_min_versions enable row level security;
revoke all on table private.app_min_versions from public, anon, authenticated;

insert into private.app_min_versions (platform) values ('android'), ('ios');

-- '1.10.0' -> {1,10,0}; int arrays compare element by element, so 1.10.0 > 1.9.0. Null for anything else.
create function private.version_parts(version text)
returns int[]
language sql
immutable
set search_path = ''
as $$
  select case when version ~ '^\d{1,4}\.\d{1,4}\.\d{1,4}$' then string_to_array(version, '.')::int[] end;
$$;

revoke all on function private.version_parts(text) from public, anon, authenticated;

-- Security definer: anon has no usage on the private schema, and the answer (two settings, nothing about any player)
-- must reach the app before sign-in. This is the one call anon may make; it takes no user id and reads one row.
create function public.app_min_version(platform text)
returns table (min_version text, store_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.min_version, m.store_url
  from private.app_min_versions m
  where m.platform = app_min_version.platform;
$$;

comment on function public.app_min_version(text) is
  'The lowest app version this platform may run and its store link (empty = not in the store). Callable signed out.';

revoke all on function public.app_min_version(text) from public, anon, authenticated;
grant execute on function public.app_min_version(text) to anon, authenticated;

-- Security definer for the same reason (upload_activity runs as the player, who can't read the table). True when the
-- build may upload; a build that sends no platform/version (from before step 56) is let in.
create function private.app_build_allowed(platform text, version text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  min_parts int[];
begin
  if platform is null and version is null then
    return true;
  end if;
  if platform is null or platform not in ('android', 'ios') or private.version_parts(version) is null then
    raise exception 'app platform and version must be android/ios and x.y.z' using errcode = '22023';
  end if;
  select private.version_parts(m.min_version) into min_parts
  from private.app_min_versions m
  where m.platform = app_build_allowed.platform;
  return min_parts is null or private.version_parts(version) >= min_parts;
end;
$$;

revoke all on function private.app_build_allowed(text, text) from public, anon, authenticated;
grant execute on function private.app_build_allowed(text, text) to authenticated;

-- upload_activity: the watch-import signature plus app_platform / app_version. A build under the minimum gets QB426, which
-- the app's queue treats as "retry later" (the trail stays in SQLite and uploads after the update), never "rejected".
drop function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text);

create function public.upload_activity(
  client_id uuid,
  activity_type public.activity_type,
  started_at_ms bigint,
  ended_at_ms bigint,
  points jsonb,
  motion jsonb default null,
  name text default null,
  note text default null,
  source public.activity_source default 'phone',
  source_app text default null,
  app_platform text default null,
  app_version text default null
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not private.app_build_allowed(app_platform, app_version) then
    raise exception 'this app version is too old to upload: update Qabza' using errcode = 'QB426';
  end if;
  if coalesce(source, 'phone') = 'phone' then
    if source_app is not null then
      raise exception 'a phone recording has no source app' using errcode = '22023';
    end if;
    return query
      select * from private.insert_activity(client_id, activity_type, started_at_ms, ended_at_ms, points, motion,
                                            name, note);
  else
    -- Watch apps send no motion hints: the phone's motion sensor wasn't there.
    if motion is not null then
      raise exception 'imports carry no motion hints' using errcode = '22023';
    end if;
    return query
      select * from private.import_activity(client_id, activity_type, started_at_ms, ended_at_ms, points, name, note,
                                            source, source_app);
  end if;
end;
$$;

comment on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text, text, text) is
  'Uploads a finished activity for the signed-in player: a phone recording, or a workout imported from a trusted app '
  '(refused with 23P01 when it overlaps one of the player''s activities, QB426 when the app build is under the '
  'minimum). Re-uploading a client_id returns the row.';

revoke all on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text, text, text) from public, anon, authenticated;
grant execute on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text, text, text) to authenticated;
