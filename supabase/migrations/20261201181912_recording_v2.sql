-- Recording flow v2 (step 19): the player names an activity and may add a note when saving it, and the phone sends a
-- motion hint per uploaded segment (on foot / cycling / in vehicle, from Android Activity Recognition or iOS Motion &
-- Fitness). A segment the phone says was in a vehicle is dropped at upload (it earns nothing) and the activity is
-- flagged phone_vehicle so the player is told why: drop, never punish (CODING_PRACTICES "Anti-cheat").
-- The hints themselves are not stored: only the flag is (collect only what a feature needs).

-- New enum values can't be used in the transaction that adds them, so only plpgsql bodies (checked when they run)
-- mention 'phone_vehicle' below.
alter type public.activity_flag add value 'phone_vehicle';

alter table public.activities
  -- Owner-only like the rest of the row (RLS "activities: owner can read"); set at upload, renamed in step 20.
  add column name text check (name is null or char_length(name) between 1 and 80),
  add column note text check (note is null or char_length(note) between 1 and 500);

comment on column public.activities.name is 'Player-chosen name (the app suggests e.g. "Evening run"). Owner-only.';
comment on column public.activities.note is 'Optional private note written when saving the activity. Owner-only.';

-- Upload ------------------------------------------------------------------------------------------------------------

drop function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb);
drop function private.insert_activity(uuid, public.activity_type, bigint, bigint, jsonb);

-- Step 15's body plus: p_motion ([{segment, kind}], kind foot | cycling | vehicle; missing = no hint) drops every fix
-- of a vehicle segment like a mocked fix (the line never bridges it) and flags phone_vehicle; p_name / p_note are
-- trimmed, blank = none. Foot and cycling hints are accepted but unused for now (no type check on them yet).
create function private.insert_activity(
  p_client_id uuid,
  p_type public.activity_type,
  p_started_at_ms bigint,
  p_ended_at_ms bigint,
  p_points jsonb,
  p_motion jsonb default null,
  p_name text default null,
  p_note text default null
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
  vehicle_count integer;
  vehicle_segs integer[];
  clean_name text := nullif(btrim(p_name), '');
  clean_note text := nullif(btrim(p_note), '');
  dropped_flags public.activity_flag[] := '{}';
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
  if char_length(clean_name) > 80 or char_length(clean_note) > 500 then
    raise exception 'name or note too long' using errcode = '22023';
  end if;

  if p_points is null or jsonb_typeof(p_points) <> 'array' then
    raise exception 'points must be an array' using errcode = '22023';
  end if;
  n := jsonb_array_length(p_points);
  if n < 2 or n > max_points then
    raise exception 'point count % out of range', n using errcode = '22023';
  end if;

  -- Motion hints: an array of {segment >= 0, kind}. Anything else is a broken client, not a reason to guess.
  if p_motion is not null then
    if jsonb_typeof(p_motion) <> 'array' or jsonb_array_length(p_motion) > n then
      raise exception 'motion must be an array' using errcode = '22023';
    end if;
    select count(*) filter (
             where jsonb_typeof(m.e) <> 'object'
                or jsonb_typeof(m.e -> 'segment') <> 'number'
                or (m.e ->> 'segment')::numeric < 0
                or (m.e ->> 'segment')::numeric <> trunc((m.e ->> 'segment')::numeric)
                or coalesce(m.e ->> 'kind', '') not in ('foot', 'cycling', 'vehicle')),
           array_agg(distinct (m.e ->> 'segment')::numeric::integer)
             filter (where m.e ->> 'kind' = 'vehicle' and jsonb_typeof(m.e -> 'segment') = 'number')
      into bad, vehicle_segs
      from jsonb_array_elements(p_motion) m (e);
    if bad > 0 then
      raise exception '% invalid motion hints', bad using errcode = '22023';
    end if;
  end if;
  vehicle_segs := coalesce(vehicle_segs, '{}');

  -- Fixes in order: time strictly increases, segments never go back, everything inside the activity's span.
  select count(*) filter (
           where q.seg is null or q.seg < 0 or q.ts_ms is null or q.lat is null or q.lng is null
              or q.lat not between -90 and 90 or q.lng not between -180 and 180
              or (q.accuracy_m is not null and (q.accuracy_m < 0 or q.accuracy_m = 'NaN'))
              or q.ts_ms < p_started_at_ms or q.ts_ms > p_ended_at_ms
              or q.ts_ms <= q.prev_ts or q.seg < q.prev_seg),
         count(*) filter (where q.mocked),
         count(*) filter (where q.seg = any (vehicle_segs))
    into bad, mocked_count, vehicle_count
    from (
      select p.*, lag(p.ts_ms) over w as prev_ts, lag(p.seg) over w as prev_seg
        from private.upload_points(p_points) p
      window w as (order by p.ord)
    ) q;
  if bad > 0 then
    raise exception '% invalid points', bad using errcode = '22023';
  end if;
  if mocked_count > 0 then
    dropped_flags := dropped_flags || 'mock_location'::public.activity_flag;
  end if;
  if vehicle_count > 0 then
    dropped_flags := dropped_flags || 'phone_vehicle'::public.activity_flag;
  end if;

  with pts as (
    select p.*, sum(p.mocked::integer) over (partition by p.seg order by p.ord) as run
      from private.upload_points(p_points) p
  ), real_fixes as (
    select p.*, count(*) over (partition by p.seg, p.run) as run_n
      from pts p
     where not p.mocked
       and not (p.seg = any (vehicle_segs))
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
  if line is null and cardinality(dropped_flags) = 0 then
    raise exception 'no segment has two fixes' using errcode = '22023';
  end if;

  return query
    insert into public.activities as a
      (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m, flags, name, note)
    values
      (caller, p_client_id, p_type, started, ended, line, accuracies, kept, coalesce(extensions.st_length(line), 0),
       dropped_flags, clean_name, clean_note)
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

revoke all on function private.insert_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text)
  from public, anon;
grant execute on function private.insert_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text)
  to authenticated;

create function public.upload_activity(
  client_id uuid,
  activity_type public.activity_type,
  started_at_ms bigint,
  ended_at_ms bigint,
  points jsonb,
  motion jsonb default null,
  name text default null,
  note text default null
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language sql
security invoker
set search_path = ''
as $$
  select * from private.insert_activity(client_id, activity_type, started_at_ms, ended_at_ms, points, motion, name, note);
$$;

comment on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text) is
  'Uploads a finished activity (trail, per-segment motion hints, name, note) for the signed-in player; re-uploading '
  'the same client_id returns the stored row.';

revoke all on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text)
  from public, anon, authenticated;
grant execute on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text)
  to authenticated;

-- Step 15's trigger; a trail may now also be missing when every fix was in a vehicle segment.
create or replace function private.prepare_activity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.trail is null
     and not ('mock_location' = any (new.flags) or 'phone_vehicle' = any (new.flags)) then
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

-- History: step 15's bodies plus the name (list) and name + note (detail). A new result column needs drop + create.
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
  flags public.activity_flag[],
  name text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s, r.new_m2, r.taken_m2, a.flags,
         a.name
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
  'The caller''s activities newest first (keyset pages of up to 100), with name, capture areas and anti-cheat flags.';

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
  flags public.activity_flag[],
  name text,
  note text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s,
         r.covered_m2, r.new_m2, r.taken_m2, r.too_late_m2, r.loop_area_m2,
         extensions.st_asgeojson(a.route::extensions.geometry, 6)::json, a.flags, a.name, a.note
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and a.id = my_activity.activity_id
$$;

comment on function public.my_activity(uuid) is
  'One of the caller''s activities with its simplified route (GeoJSON, no timestamps; null when none is stored), '
  'capture breakdown, anti-cheat flags, name and note. Owner-only.';

revoke all on function public.my_activities(timestamptz, uuid, integer) from public, anon;
revoke all on function public.my_activity(uuid) from public, anon;
grant execute on function public.my_activities(timestamptz, uuid, integer) to authenticated;
grant execute on function public.my_activity(uuid) to authenticated;

-- Export: step 15's document plus each activity's name and note.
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
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
