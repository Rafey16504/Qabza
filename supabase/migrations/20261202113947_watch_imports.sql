-- Watch imports (step 26): workouts a watch app wrote to Health Connect are uploaded through the same
-- public.upload_activity path, insert trigger and anti-cheat as a phone recording, and earn full territory (owner's
-- call), but only from a list of trusted watch / fitness apps (Health Connect records which app wrote a workout; an
-- app can't claim another's name). Imports carry no per-fix mock flag, so that list is their mock-location check.
-- Only new workouts are imported (the phone keeps the cursor) and one that overlaps an activity the player already has
-- is refused with 23P01 (the phone shows it in the inbox as "already recorded"), so a walk never counts twice.

create type public.activity_source as enum ('phone', 'health_connect');

alter table public.activities
  add column source public.activity_source not null default 'phone',
  -- The writing app's id (Android package name), for audit and the trusted list; null for phone recordings.
  add column source_app text check (source_app is null or char_length(source_app) between 1 and 200),
  add constraint activities_source_app check ((source = 'phone') = (source_app is null));

comment on column public.activities.source is 'Where the trail came from: recorded by Qabza on the phone or imported.';
comment on column public.activities.source_app is 'The app that wrote an imported workout (package name). Owner-only.';

-- Watch apps often leave a fix's accuracy out. Capture drops fixes without one (null never passes the cutoff), so an
-- import's unknown accuracy is stored as this value instead: a watch's own GPS, judged like a good phone fix. The
-- speed / acceleration checks and the trusted-app list still apply. Phone recordings keep their nulls.
alter table private.capture_config
  add column import_unknown_accuracy_m real not null default 10 check (import_unknown_accuracy_m > 0);

comment on column private.capture_config.import_unknown_accuracy_m is
  'Accuracy (m) stored for an imported fix that came without one; below accuracy_cutoff_m so it can count.';

-- Trusted apps ------------------------------------------------------------------------------------------------------

create table private.trusted_import_apps (
  source public.activity_source not null check (source <> 'phone'),
  app_id text not null check (char_length(app_id) between 1 and 200),
  name text not null check (char_length(name) between 1 and 60),
  primary key (source, app_id)
);

comment on table private.trusted_import_apps is
  'Watch / fitness apps whose Health Connect workouts may be imported. Package names to re-check on a device (26b).';

alter table private.trusted_import_apps enable row level security;
revoke all on table private.trusted_import_apps from public, anon, authenticated;

insert into private.trusted_import_apps (source, app_id, name) values
  ('health_connect', 'com.garmin.android.apps.connectmobile', 'Garmin Connect'),
  ('health_connect', 'com.sec.android.app.shealth', 'Samsung Health'),
  ('health_connect', 'com.fitbit.FitbitMobile', 'Fitbit'),
  ('health_connect', 'com.google.android.apps.fitness', 'Google Fit'),
  ('health_connect', 'fi.polar.polarflow', 'Polar Flow'),
  ('health_connect', 'com.stt.android.suunto', 'Suunto'),
  ('health_connect', 'com.yf.smart.coros.dist', 'COROS'),
  ('health_connect', 'com.huawei.health', 'Huawei Health'),
  ('health_connect', 'com.huami.watch.hmwatchmanager', 'Zepp'),
  ('health_connect', 'com.withings.wiscale2', 'Withings');

-- Definer: the list sits in the unexposed private schema; it is the same for every player and holds nothing personal.
create function private.import_apps()
returns table (source public.activity_source, app_id text, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.source, t.app_id, t.name from private.trusted_import_apps t order by t.name;
$$;

revoke all on function private.import_apps() from public, anon;
grant execute on function private.import_apps() to authenticated;

create function public.import_apps()
returns table (source public.activity_source, app_id text, name text)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.import_apps();
$$;

comment on function public.import_apps() is 'Apps whose workouts the phone may import (the server checks again).';

revoke all on function public.import_apps() from public, anon, authenticated;
grant execute on function public.import_apps() to authenticated;

-- Import ------------------------------------------------------------------------------------------------------------

-- Definer like insert_activity (which it calls, so validation, zones, anti-cheat and the capture job are the same):
-- acts on auth.uid() rows only. Order matters: a retry of an accepted import returns its row before the overlap check
-- (it would overlap itself), then the trusted-app check, then the overlap check under a per-player lock so two
-- overlapping imports sent at once can't both get in.
create function private.import_activity(
  p_client_id uuid,
  p_type public.activity_type,
  p_started_at_ms bigint,
  p_ended_at_ms bigint,
  p_points jsonb,
  p_name text,
  p_note text,
  p_source public.activity_source,
  p_source_app text
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  caller uuid := (select auth.uid());
  inserted record;
  points jsonb := p_points;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  return query
    select a.id, a.status, a.distance_m from public.activities a
     where a.owner_id = caller and a.client_id = p_client_id;
  if found then
    return;
  end if;

  if p_source is null or p_source = 'phone' or p_started_at_ms is null or p_ended_at_ms is null
     or not exists (select 1 from private.trusted_import_apps t
                     where t.source = p_source and t.app_id = p_source_app) then
    raise exception 'imports only come from trusted apps' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('qabza.import:' || caller::text, 0));
  if exists (
    select 1 from public.activities a
     where a.owner_id = caller
       and a.started_at < to_timestamp(p_ended_at_ms / 1000.0)
       and a.ended_at > to_timestamp(p_started_at_ms / 1000.0)
  ) then
    raise exception 'overlaps an activity the player already has' using errcode = '23P01';
  end if;

  if jsonb_typeof(p_points) = 'array' then
    select jsonb_agg(
             case when jsonb_typeof(e.v) = 'object' and coalesce(jsonb_typeof(e.v -> 'accuracyM'), 'null') = 'null'
                  then e.v || jsonb_build_object('accuracyM', c.import_unknown_accuracy_m)
                  else e.v end
             order by e.ord)
      into points
      from jsonb_array_elements(p_points) with ordinality e (v, ord)
      cross join private.capture_config c
     where c.activity_type = p_type;
  end if;

  select * into inserted
    from private.insert_activity(p_client_id, p_type, p_started_at_ms, p_ended_at_ms, points, null, p_name, p_note);
  update public.activities a
     set source = p_source, source_app = p_source_app
   where a.id = inserted.id and a.owner_id = caller;
  return query select inserted.id, inserted.status, inserted.distance_m;
end;
$$;

revoke all on function private.import_activity(uuid, public.activity_type, bigint, bigint, jsonb, text, text,
  public.activity_source, text) from public, anon;
grant execute on function private.import_activity(uuid, public.activity_type, bigint, bigint, jsonb, text, text,
  public.activity_source, text) to authenticated;

-- Still the one way a trail reaches the server: step 19's signature plus source / source_app (phone when left out).
drop function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text);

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
  source_app text default null
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language plpgsql
security invoker
set search_path = ''
as $$
begin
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
  public.activity_source, text) is
  'Uploads a finished activity for the signed-in player: a phone recording, or a workout imported from a trusted app '
  '(refused with 23P01 when it overlaps one of the player''s activities). Re-uploading a client_id returns the row.';

revoke all on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text) from public, anon, authenticated;
grant execute on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text) to authenticated;

-- Export ------------------------------------------------------------------------------------------------------------

-- Step 25's body plus each activity's source and source app.
create or replace function public.export_my_data()
returns json
language sql
stable
security invoker
set search_path = ''
as $$
  select json_build_object(
    'format', 'qabza-export-1',
    'exported_at', now(),
    'profile', (select json_build_object('display_name', p.display_name, 'created_at', p.created_at)
                  from public.profiles p where p.id = (select auth.uid())),
    'privacy_zones', coalesce((
      select json_agg(json_build_object('label', z.label, 'lat', z.lat, 'lng', z.lng, 'radius_m', z.radius_m,
                                        'created_at', z.created_at) order by z.created_at)
        from public.privacy_zones z where z.owner_id = (select auth.uid())), '[]'::json),
    'activities', coalesce((
      select json_agg(json_build_object(
               'id', a.id, 'type', a.type, 'name', a.name, 'note', a.note, 'status', a.status,
               'source', a.source, 'source_app', a.source_app,
               'started_at', a.started_at, 'ended_at', a.ended_at,
               'distance_m', a.distance_m, 'moving_s', a.moving_s, 'loop_area_m2', a.loop_area_m2,
               'uploaded_at', a.created_at, 'flags', a.flags,
               'capture', (select json_build_object('covered_m2', r.covered_m2, 'new_m2', r.new_m2,
                                                    'taken_m2', r.taken_m2, 'too_late_m2', r.too_late_m2,
                                                    'processed_at', r.processed_at)
                             from public.capture_results r where r.activity_id = a.id),
               'route', extensions.st_asgeojson(a.route::extensions.geometry, 6)::json,
               'raw_fixes', (
                 select json_agg(s.fixes order by s.seg)
                   from (
                     select d.seg, json_agg(json_build_array(round(extensions.st_x(d.geom)::numeric, 7),
                                                             round(extensions.st_y(d.geom)::numeric, 7),
                                                             extensions.st_m(d.geom)::bigint,
                                                             a.accuracies_m[d.ord::integer]) order by d.ord) as fixes
                       from (
                         select p.path[1] as seg, p.geom,
                                row_number() over (order by p.path[1], p.path[2]) as ord
                           from extensions.st_dumppoints(a.trail::extensions.geometry) p
                       ) d
                      group by d.seg
                   ) s
               )
             ) order by a.started_at)
        from public.activities a where a.owner_id = (select auth.uid())), '[]'::json),
    'routes', coalesce((
      select json_agg(json_build_object(
               'id', r.id, 'name', r.name, 'activity_type', r.activity_type, 'snapped', r.snapped,
               'distance_m', r.distance_m, 'loop_closed', r.loop_closed, 'created_at', r.created_at,
               'path', extensions.st_asgeojson(r.path::extensions.geometry, 6)::json
             ) order by r.created_at)
        from public.routes r where r.owner_id = (select auth.uid())), '[]'::json),
    'friendships', coalesce((
      select json_agg(json_build_object(
               'player_id', case when f.requester_id = (select auth.uid()) then f.addressee_id else f.requester_id end,
               'you_asked', f.requester_id = (select auth.uid()), 'status', f.status,
               'created_at', f.created_at, 'accepted_at', f.accepted_at
             ) order by f.created_at)
        from public.friendships f where (select auth.uid()) in (f.requester_id, f.addressee_id)), '[]'::json),
    'contests', private.export_contests(),
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
