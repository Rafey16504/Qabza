-- Anti-cheat basics (step 15, game-design.md §2 "GPS quality" + §5b). Three checks, each of which drops the fixes it
-- catches (they earn nothing) and flags the activity so the player is told why, never silently:
-- 1. mock_location: the phone reported the fix as coming from a mock provider (Android, iOS simulation). Such fixes are
--    rejected at upload and never stored; the trail is split where they were.
-- 2. vehicle_speed: straight-line speed held for a minute faster than anyone moves under their own power.
-- 3. impossible_acceleration: speed over the window before a fix and the window after it differ by more than a body
--    (or a bike) can speed up or slow down: a teleport or a GPS glitch that the step checks only split.
-- Flags are computed once, when the activity is stored (the raw trail is deleted after 30 days), and kept on the row.
-- Capture (clean_trail) re-runs the same motion checks on the stored trail, so re-processing stays idempotent.

create type public.activity_flag as enum ('mock_location', 'vehicle_speed', 'impossible_acceleration');

alter table public.activities
  -- Why parts of this activity earned nothing (anti-cheat). Set on insert, never derived later.
  add column flags public.activity_flag[] not null default '{}';

comment on column public.activities.flags is
  'Anti-cheat reasons (step 15): fixes dropped as mocked, vehicle speed or impossible acceleration. Set on insert.';

-- Tuning (CODING_PRACTICES "Geometry & Capture"): units in the names, one row per activity type.
alter table private.capture_config
  -- Straight-line speed held over both halves of a vehicle_window_s window around a fix above which it is vehicle
  -- travel (private.trail_motion_checks).
  add column vehicle_speed_mps double precision check (vehicle_speed_mps > 0),
  add column vehicle_window_s double precision check (vehicle_window_s > 0),
  -- Change between the speed over the accel_window_s before a fix and the one after it, per second between the two
  -- windows' centres, above which the fix is an impossible acceleration.
  add column max_accel_mps2 double precision check (max_accel_mps2 > 0),
  add column accel_window_s double precision check (accel_window_s > 0);

-- 6 m/s (21.6 km/h) for a minute is beyond any walker and 7 m/s beyond any club runner; 13 m/s (47 km/h) for a
-- minute is a motor vehicle on a city bike ride. A human or a bike changes speed by well under 1 m/s² averaged over
-- 10 s windows; 2 m/s² leaves room for GPS noise.
update private.capture_config c
   set vehicle_speed_mps = v.speed, vehicle_window_s = 60, max_accel_mps2 = 2, accel_window_s = 10
  from (values ('walk'::public.activity_type, 6.0), ('run', 7.0), ('cycle', 13.0)) as v (type, speed)
 where c.activity_type = v.type;

alter table private.capture_config
  alter column vehicle_speed_mps set not null,
  alter column vehicle_window_s set not null,
  alter column max_accel_mps2 set not null,
  alter column accel_window_s set not null;

-- Motion checks ---------------------------------------------------------------------------------------------------

-- Per accurate fix (trail point order, 1-based like accuracies_m): vehicle travel or impossible acceleration. Fixes over
-- the accuracy cutoff and lone spikes (clean_trail's step check) are skipped: capture drops them anyway, and a single
-- GPS glitch shouldn't flag an honest player. Speeds are straight-line distance over time across a
-- window, so GPS jitter can't inflate them; windows stay inside one segment and must be at least half full.
-- Vehicle: the half windows before and after a fix (vehicle_window / 2 each) are both too fast. Requiring both keeps a
-- one-off jump from reading as a drive; every fix within half a window of such a fix is vehicle travel too, so the
-- start and end of a drive (and the stop at a light in it) go with it.
-- Impossible acceleration: the speeds over the accel windows before and after a fix differ by more than
-- max_accel_mps2 per second between the two windows' centres.
-- Window sizes are parameters because a window frame can't read a table column.
create function private.trail_motion_checks(
  p_trail extensions.geography,
  p_accuracies real[],
  p_accuracy_cutoff_m real,
  p_max_speed_mps double precision,
  p_max_jump_m double precision,
  p_vehicle_speed_mps double precision,
  p_vehicle_window_ms double precision,
  p_max_accel_mps2 double precision,
  p_accel_window_ms double precision
)
returns table (ord bigint, vehicle boolean, impossible_accel boolean)
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  with fixes as (
    select d.path[1] as seg,
           row_number() over (order by d.path[1], d.path[2]) as ord,
           d.geom::extensions.geography as geog,
           extensions.st_m(d.geom) as ts_ms
      from extensions.st_dumppoints(p_trail::extensions.geometry) d
  ), accurate as (
    select f.* from fixes f where p_accuracies[f.ord::integer] <= p_accuracy_cutoff_m
  ), stepped as (
    select a.*,
           private.step_ok((lag(a.geog) over w)::extensions.geometry, lag(a.ts_ms) over w, a.geog::extensions.geometry,
                           a.ts_ms, p_max_speed_mps, p_max_jump_m)
           or private.step_ok(a.geog::extensions.geometry, a.ts_ms, (lead(a.geog) over w)::extensions.geometry,
                              lead(a.ts_ms) over w, p_max_speed_mps, p_max_jump_m) as kept
      from accurate a
    window w as (partition by a.seg order by a.ord)
  ), despiked as (
    select s.seg, s.ord, s.geog, s.ts_ms from stepped s where s.kept
  ), windows as (
    select a.seg, a.ord, a.geog, a.ts_ms,
           first_value(a.geog) over vb as vb_geog, first_value(a.ts_ms) over vb as vb_ts,
           last_value(a.geog) over vf as vf_geog, last_value(a.ts_ms) over vf as vf_ts,
           first_value(a.geog) over ab as ab_geog, first_value(a.ts_ms) over ab as ab_ts,
           last_value(a.geog) over af as af_geog, last_value(a.ts_ms) over af as af_ts
      from despiked a
    window vb as (partition by a.seg order by a.ts_ms range between p_vehicle_window_ms / 2 preceding and current row),
           vf as (partition by a.seg order by a.ts_ms range between current row and p_vehicle_window_ms / 2 following),
           ab as (partition by a.seg order by a.ts_ms range between p_accel_window_ms preceding and current row),
           af as (partition by a.seg order by a.ts_ms range between current row and p_accel_window_ms following)
  ), speeds as (
    select w.seg, w.ord, w.ts_ms,
           case when w.ts_ms - w.vb_ts >= p_vehicle_window_ms / 4
                 and w.vf_ts - w.ts_ms >= p_vehicle_window_ms / 4
                then least(extensions.st_distance(w.vb_geog, w.geog) / ((w.ts_ms - w.vb_ts) / 1000.0),
                           extensions.st_distance(w.geog, w.vf_geog) / ((w.vf_ts - w.ts_ms) / 1000.0))
           end as sustained_mps,
           case when w.ts_ms - w.ab_ts >= p_accel_window_ms / 2 and w.af_ts - w.ts_ms >= p_accel_window_ms / 2
                then abs(extensions.st_distance(w.geog, w.af_geog) / ((w.af_ts - w.ts_ms) / 1000.0)
                         - extensions.st_distance(w.ab_geog, w.geog) / ((w.ts_ms - w.ab_ts) / 1000.0))
                     / ((w.af_ts - w.ab_ts) / 2000.0)
           end as accel_mps2
      from windows w
  )
  select s.ord,
         coalesce(bool_or(s.sustained_mps > p_vehicle_speed_mps) over (
                    partition by s.seg order by s.ts_ms
                    range between p_vehicle_window_ms / 2 preceding and p_vehicle_window_ms / 2 following), false),
         coalesce(s.accel_mps2 > p_max_accel_mps2, false)
    from speeds s;
$$;

-- The motion checks with an activity type's tuning.
create function private.trail_motion(
  p_trail extensions.geography, p_accuracies real[], p_type public.activity_type
)
returns table (ord bigint, vehicle boolean, impossible_accel boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.*
    from private.capture_config c,
         private.trail_motion_checks(p_trail, p_accuracies, c.accuracy_cutoff_m, c.max_speed_mps, c.max_jump_m,
                                     c.vehicle_speed_mps,
                                     c.vehicle_window_s * 1000, c.max_accel_mps2, c.accel_window_s * 1000) m
   where c.activity_type = p_type;
$$;

-- The flags the motion checks raise on a trail (sorted, no repeats).
create function private.motion_flags(
  p_trail extensions.geography, p_accuracies real[], p_type public.activity_type
)
returns public.activity_flag[]
language sql
stable
security invoker
set search_path = ''
as $$
  select array_remove(array[case when bool_or(m.vehicle) then 'vehicle_speed'::public.activity_flag end,
                             case when bool_or(m.impossible_accel) then 'impossible_acceleration'::public.activity_flag end],
                       null)
    from private.trail_motion(p_trail, p_accuracies, p_type) m;
$$;

-- clean_trail (step 8) now also drops the fixes the motion checks catch; the rest of the body is unchanged.
create or replace function private.clean_trail(p_activity_id uuid)
returns table (piece integer, geom extensions.geometry)
language sql
stable
security invoker
set search_path = ''
as $$
  with activity as (
    select a.trail, a.accuracies_m, a.type, c.*
      from public.activities a
      join private.capture_config c on c.activity_type = a.type
     where a.id = p_activity_id
  ), caught as (
    select m.ord
      from activity, private.trail_motion(activity.trail, activity.accuracies_m, activity.type) m
     where m.vehicle or m.impossible_accel
  ), dumped as (
    select d.path[1] as seg,
           row_number() over (order by d.path[1], d.path[2]) as ord,
           d.geom
      from activity, extensions.st_dumppoints(activity.trail::extensions.geometry) d
  ), accurate as (
    select d.seg, d.ord, d.geom, extensions.st_m(d.geom) as ts_ms
      from dumped d, activity
     where activity.accuracies_m[d.ord::integer] <= activity.accuracy_cutoff_m
       and d.ord not in (select caught.ord from caught)
  ), stepped as (
    select p.*,
           private.step_ok(lag(p.geom) over w, lag(p.ts_ms) over w, p.geom, p.ts_ms,
                           activity.max_speed_mps, activity.max_jump_m) as in_ok,
           private.step_ok(p.geom, p.ts_ms, lead(p.geom) over w, lead(p.ts_ms) over w,
                           activity.max_speed_mps, activity.max_jump_m) as out_ok
      from accurate p, activity
    window w as (partition by p.seg order by p.ord)
  ), despiked as (
    select s.seg, s.ord, s.geom, s.ts_ms
      from stepped s
     where s.in_ok or s.out_ok
  ), breaks as (
    select d.*,
           case
             when lag(d.seg) over w is distinct from d.seg then 1
             when (d.ts_ms - lag(d.ts_ms) over w) / 1000.0 > activity.max_gap_s then 1
             when not private.step_ok(lag(d.geom) over w, lag(d.ts_ms) over w, d.geom, d.ts_ms,
                                      activity.max_speed_mps, activity.max_jump_m) then 1
             else 0
           end as brk
      from despiked d, activity
    window w as (order by d.ord)
  ), pieces as (
    select b.*, sum(b.brk) over (order by b.ord)::integer as piece
      from breaks b
  )
  select p.piece, extensions.st_makeline(p.geom order by p.ord)
    from pieces p, activity
   group by p.piece, activity.min_piece_points
  having count(*) >= activity.min_piece_points;
$$;

-- Upload: mocked fixes are rejected ------------------------------------------------------------------------------

-- Each upload point may carry "mocked" (missing = false, a non-boolean fails the cast with 22P02).
drop function private.upload_points(jsonb);
create function private.upload_points(points jsonb)
returns table (
  ord bigint, seg integer, ts_ms bigint, lat double precision, lng double precision, accuracy_m real, mocked boolean
)
language sql
immutable
security invoker
set search_path = ''
as $$
  select t.ord, (t.e ->> 'segment')::integer, (t.e ->> 'tsMs')::bigint, (t.e ->> 'lat')::double precision,
         (t.e ->> 'lng')::double precision, (t.e ->> 'accuracyM')::real, coalesce((t.e ->> 'mocked')::boolean, false)
    from jsonb_array_elements(points) with ordinality as t (e, ord);
$$;

revoke all on function private.upload_points(jsonb) from public, anon, authenticated;

-- Step 7's body with mocked fixes left out: every mocked fix starts a new run (like a privacy zone), so the line never
-- bridges them, and runs with a single fix are dropped. Any mocked fix flags the activity. When every fix was mocked
-- the activity is still stored (flagged, no trail, distance 0) so the player is told why it earned nothing.
create or replace function private.insert_activity(
  p_client_id uuid,
  p_type public.activity_type,
  p_started_at_ms bigint,
  p_ended_at_ms bigint,
  p_points jsonb
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- Six hours at one fix a second; matches maxUploadPoints in packages/shared.
  max_points constant integer := 21600;
  max_duration constant interval := interval '24 hours';
  clock_skew constant interval := interval '5 minutes';
  caller uuid := (select auth.uid());
  started timestamptz;
  ended timestamptz;
  n integer;
  bad integer;
  mocked_count integer;
  line extensions.geography;
  accuracies real[];
  kept integer;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- Idempotency first: a retry of an accepted upload returns the stored row, whatever it sends this time.
  return query
    select a.id, a.status, a.distance_m from public.activities a
     where a.owner_id = caller and a.client_id = p_client_id;
  if found then
    return;
  end if;

  if p_client_id is null or p_type is null or p_started_at_ms is null or p_ended_at_ms is null then
    raise exception 'missing activity fields' using errcode = '22023';
  end if;
  started := to_timestamp(p_started_at_ms / 1000.0);
  ended := to_timestamp(p_ended_at_ms / 1000.0);
  if ended < started or ended - started > max_duration or ended > now() + clock_skew then
    raise exception 'activity times out of range' using errcode = '22023';
  end if;

  if p_points is null or jsonb_typeof(p_points) <> 'array' then
    raise exception 'points must be an array' using errcode = '22023';
  end if;
  n := jsonb_array_length(p_points);
  if n < 2 or n > max_points then
    raise exception 'point count % out of range', n using errcode = '22023';
  end if;

  -- Fixes in order: time strictly increases, segments never go back, everything inside the activity's span.
  select count(*) filter (
           where q.seg is null or q.seg < 0 or q.ts_ms is null or q.lat is null or q.lng is null
              or q.lat not between -90 and 90 or q.lng not between -180 and 180
              or (q.accuracy_m is not null and (q.accuracy_m < 0 or q.accuracy_m = 'NaN'))
              or q.ts_ms < p_started_at_ms or q.ts_ms > p_ended_at_ms
              or q.ts_ms <= q.prev_ts or q.seg < q.prev_seg),
         count(*) filter (where q.mocked)
    into bad, mocked_count
    from (
      select p.*, lag(p.ts_ms) over w as prev_ts, lag(p.seg) over w as prev_seg
        from private.upload_points(p_points) p
      window w as (order by p.ord)
    ) q;
  if bad > 0 then
    raise exception '% invalid points', bad using errcode = '22023';
  end if;

  with pts as (
    select p.*, sum(p.mocked::integer) over (partition by p.seg order by p.ord) as run
      from private.upload_points(p_points) p
  ), real_fixes as (
    select p.*, count(*) over (partition by p.seg, p.run) as run_n
      from pts p
     where not p.mocked
  ), good as (
    select r.* from real_fixes r where r.run_n >= 2
  ), lines as (
    select g.seg, g.run,
           extensions.st_makeline(
             extensions.st_setsrid(extensions.st_makepointm(g.lng, g.lat, g.ts_ms), 4326) order by g.ord
           ) as geom
      from good g
     group by g.seg, g.run
  )
  select (select extensions.st_multi(extensions.st_collect(l.geom order by l.seg, l.run))::extensions.geography
            from lines l),
         (select array_agg(g.accuracy_m order by g.ord) from good g),
         (select count(*)::integer from good)
    into line, accuracies, kept;
  if line is null and mocked_count = 0 then
    raise exception 'no segment has two fixes' using errcode = '22023';
  end if;

  return query
    insert into public.activities as a
      (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m, flags)
    values
      (caller, p_client_id, p_type, started, ended, line, accuracies, kept, coalesce(extensions.st_length(line), 0),
       case when mocked_count > 0 then '{mock_location}'::public.activity_flag[] else '{}' end)
    on conflict (owner_id, client_id) do nothing
    returning a.id, a.status, a.distance_m;
  if not found then
    -- A concurrent retry won the insert: return its row.
    return query
      select a.id, a.status, a.distance_m from public.activities a
       where a.owner_id = caller and a.client_id = p_client_id;
  end if;
end;
$$;

-- Step 14's trigger, plus: a trail may be missing only when every fix was mocked, and the motion flags are set from the
-- full trail before privacy zones strip it (flags are booleans, so they reveal nothing about the zones).
create or replace function private.prepare_activity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.trail is null and not ('mock_location' = any (new.flags)) then
    raise exception 'an activity needs a trail' using errcode = '22023';
  end if;
  perform 1 from public.profiles p where p.id = new.owner_id for key share;
  new.moving_s := coalesce(new.moving_s, private.moving_seconds(new.trail), 0);
  if new.trail is null then
    new.accuracies_m := null;
    new.point_count := 0;
    return new;
  end if;
  new.flags := (
    select coalesce(array_agg(distinct f order by f), '{}')
      from unnest(new.flags || private.motion_flags(new.trail, new.accuracies_m, new.type)) f
  );
  if exists (select 1 from public.privacy_zones z where z.owner_id = new.owner_id) then
    select s.trail, s.accuracies_m, s.point_count
      into new.trail, new.accuracies_m, new.point_count
      from private.strip_zones(new.owner_id, new.trail, new.accuracies_m) s;
  end if;
  new.route := private.simplify_route(new.trail);
  return new;
end;
$$;

revoke all on function private.trail_motion_checks(extensions.geography, real[], real, double precision,
                                                   double precision, double precision, double precision,
                                                   double precision, double precision)
  from public, anon, authenticated;
revoke all on function private.trail_motion(extensions.geography, real[], public.activity_type)
  from public, anon, authenticated;
revoke all on function private.motion_flags(extensions.geography, real[], public.activity_type)
  from public, anon, authenticated;

-- The flags reach the player -------------------------------------------------------------------------------------

-- Copied onto the capture result so the summary hears them over Realtime with the result itself.
alter table public.capture_results add column flags public.activity_flag[] not null default '{}';

comment on column public.capture_results.flags is 'The activity''s anti-cheat flags (copied from activities.flags).';

create function private.capture_result_flags()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.flags := coalesce((select a.flags from public.activities a where a.id = new.activity_id), '{}');
  return new;
end;
$$;

revoke all on function private.capture_result_flags() from public, anon, authenticated;

create trigger capture_results_flags
  before insert or update on public.capture_results
  for each row execute function private.capture_result_flags();

-- History: same bodies as step 14 plus the flags (a new result column needs drop + create).
drop function public.my_activities(timestamptz, uuid, integer);
create function public.my_activities(
  before_started_at timestamptz default null,
  before_id uuid default null,
  page_size integer default 30
)
returns table (
  id uuid,
  type public.activity_type,
  status public.activity_status,
  started_at timestamptz,
  ended_at timestamptz,
  distance_m double precision,
  moving_s double precision,
  new_m2 double precision,
  taken_m2 double precision,
  flags public.activity_flag[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s, r.new_m2, r.taken_m2, a.flags
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and (my_activities.before_started_at is null
          or (a.started_at, a.id) < (my_activities.before_started_at,
                                     coalesce(my_activities.before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
   order by a.started_at desc, a.id desc
   limit least(greatest(coalesce(my_activities.page_size, 30), 1), 100)
$$;

comment on function public.my_activities(timestamptz, uuid, integer) is
  'The caller''s activities newest first (keyset pages of up to 100), with capture areas and anti-cheat flags.';

drop function public.my_activity(uuid);
create function public.my_activity(activity_id uuid)
returns table (
  id uuid,
  type public.activity_type,
  status public.activity_status,
  started_at timestamptz,
  ended_at timestamptz,
  distance_m double precision,
  moving_s double precision,
  covered_m2 double precision,
  new_m2 double precision,
  taken_m2 double precision,
  too_late_m2 double precision,
  loop_area_m2 double precision,
  trail json,
  flags public.activity_flag[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s,
         r.covered_m2, r.new_m2, r.taken_m2, r.too_late_m2, r.loop_area_m2,
         extensions.st_asgeojson(a.route::extensions.geometry, 6)::json, a.flags
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and a.id = my_activity.activity_id
$$;

comment on function public.my_activity(uuid) is
  'One of the caller''s activities with its simplified route (GeoJSON, no timestamps; null when none is stored), '
  'capture breakdown and anti-cheat flags. Owner-only.';

revoke all on function public.my_activities(timestamptz, uuid, integer) from public, anon;
revoke all on function public.my_activity(uuid) from public, anon;
grant execute on function public.my_activities(timestamptz, uuid, integer) to authenticated;
grant execute on function public.my_activity(uuid) to authenticated;

-- Export: step 14's document plus each activity's anti-cheat flags.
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
               'id', a.id, 'type', a.type, 'status', a.status, 'started_at', a.started_at, 'ended_at', a.ended_at,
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
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
