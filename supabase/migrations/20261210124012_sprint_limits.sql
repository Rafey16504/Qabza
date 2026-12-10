-- Step 47 (owner, 2026-12-10): sprints aren't vehicles, and a "Hybrid" type for walk + run outings.
-- A 2 min/km sprint (8.3 m/s) broke run's 7 m/s vehicle limit and walk's 6 m/s one. The 800 m world record averages
-- 7.9 m/s and the 2000 m one 7.04 m/s, so for every on-foot type (walk, run, hybrid; cycle unchanged):
--   - one fix to the next (max_speed_mps, also clean_trail's spike and hop checks): 12.5 m/s (walk 7, run 10 before),
--     and max_jump_m 150 m for walk too;
--   - held over the 60 s vehicle window: 9.5 m/s when the phone's motion sensor said on foot for every kept segment
--     (activities.motion_on_foot, set at upload), else 8.5 m/s;
--   - new: held over a 5 min window (long_vehicle_window_s): 7 m/s, which no honest outing keeps up, so a car at
--     city speed is caught even below the 60 s limit.
-- A slow rickshaw (4-6 m/s) is a runner's speed: only the phone's vehicle hint (phone_vehicle) catches it, and step
-- cadence once step 48 exists. Never tighten the speeds to catch it: no honest activity may be flagged.
-- The phone mirrors max_speed_mps in recorderConfig.maxPlausibleSpeedMps.

alter table private.capture_config
  -- The 60 s vehicle speed used instead of vehicle_speed_mps when the phone said the activity was on foot.
  add column vehicle_speed_on_foot_mps double precision check (vehicle_speed_on_foot_mps > 0),
  -- Straight-line speed held over both halves of a long_vehicle_window_s window around a fix above which it is
  -- vehicle travel: catches a slow drive the 60 s check lets through.
  add column long_vehicle_speed_mps double precision check (long_vehicle_speed_mps > 0),
  add column long_vehicle_window_s double precision check (long_vehicle_window_s > 0);

update private.capture_config c
   set max_speed_mps = 12.5, max_jump_m = 150, vehicle_speed_mps = 8.5, vehicle_speed_on_foot_mps = 9.5,
       long_vehicle_speed_mps = 7, long_vehicle_window_s = 300
 where c.activity_type in ('walk', 'run');
-- Cycle keeps its limits; the long window at the same speed adds nothing a ride could fail.
update private.capture_config c
   set vehicle_speed_on_foot_mps = c.vehicle_speed_mps, long_vehicle_speed_mps = c.vehicle_speed_mps,
       long_vehicle_window_s = 300
 where c.activity_type = 'cycle';

alter table private.capture_config
  alter column vehicle_speed_on_foot_mps set not null,
  alter column long_vehicle_speed_mps set not null,
  alter column long_vehicle_window_s set not null;

-- Hybrid: a copy of run's row (limits, corridor, loops, everything).
insert into private.capture_config
select (jsonb_populate_record(null::private.capture_config, to_jsonb(c) || '{"activity_type": "hybrid"}')).*
  from private.capture_config c
 where c.activity_type = 'run';

alter table public.activities
  add column motion_on_foot boolean not null default false;
comment on column public.activities.motion_on_foot is
  'The phone''s motion sensor said on foot for every kept segment (step 47): raises the 60 s vehicle limit to '
  'capture_config.vehicle_speed_on_foot_mps. A hint only; imports and phones without motion data leave it false.';

-- Motion checks --------------------------------------------------------------------------------------------------

-- The anti-cheat checks' body plus the long vehicle window (same rule as the 60 s one: both half windows too fast,
-- and every fix within half a window of such a fix goes with it).
create function private.trail_motion_checks(
  p_trail extensions.geography,
  p_accuracies real[],
  p_accuracy_cutoff_m real,
  p_max_speed_mps double precision,
  p_max_jump_m double precision,
  p_vehicle_speed_mps double precision,
  p_vehicle_window_ms double precision,
  p_long_vehicle_speed_mps double precision,
  p_long_vehicle_window_ms double precision,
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
           first_value(a.geog) over lb as lb_geog, first_value(a.ts_ms) over lb as lb_ts,
           last_value(a.geog) over lf as lf_geog, last_value(a.ts_ms) over lf as lf_ts,
           first_value(a.geog) over ab as ab_geog, first_value(a.ts_ms) over ab as ab_ts,
           last_value(a.geog) over af as af_geog, last_value(a.ts_ms) over af as af_ts
      from despiked a
    window vb as (partition by a.seg order by a.ts_ms range between p_vehicle_window_ms / 2 preceding and current row),
           vf as (partition by a.seg order by a.ts_ms range between current row and p_vehicle_window_ms / 2 following),
           lb as (partition by a.seg order by a.ts_ms
                  range between p_long_vehicle_window_ms / 2 preceding and current row),
           lf as (partition by a.seg order by a.ts_ms
                  range between current row and p_long_vehicle_window_ms / 2 following),
           ab as (partition by a.seg order by a.ts_ms range between p_accel_window_ms preceding and current row),
           af as (partition by a.seg order by a.ts_ms range between current row and p_accel_window_ms following)
  ), speeds as (
    select w.seg, w.ord, w.ts_ms,
           case when w.ts_ms - w.vb_ts >= p_vehicle_window_ms / 4
                 and w.vf_ts - w.ts_ms >= p_vehicle_window_ms / 4
                then least(extensions.st_distance(w.vb_geog, w.geog) / ((w.ts_ms - w.vb_ts) / 1000.0),
                           extensions.st_distance(w.geog, w.vf_geog) / ((w.vf_ts - w.ts_ms) / 1000.0))
           end as sustained_mps,
           case when w.ts_ms - w.lb_ts >= p_long_vehicle_window_ms / 4
                 and w.lf_ts - w.ts_ms >= p_long_vehicle_window_ms / 4
                then least(extensions.st_distance(w.lb_geog, w.geog) / ((w.ts_ms - w.lb_ts) / 1000.0),
                           extensions.st_distance(w.geog, w.lf_geog) / ((w.lf_ts - w.ts_ms) / 1000.0))
           end as long_mps,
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
                    range between p_vehicle_window_ms / 2 preceding and p_vehicle_window_ms / 2 following), false)
         or coalesce(bool_or(s.long_mps > p_long_vehicle_speed_mps) over (
                    partition by s.seg order by s.ts_ms
                    range between p_long_vehicle_window_ms / 2 preceding and p_long_vehicle_window_ms / 2 following),
                    false),
         coalesce(s.accel_mps2 > p_max_accel_mps2, false)
    from speeds s;
$$;

-- The motion checks with an activity type's tuning; p_on_foot is activities.motion_on_foot.
create function private.trail_motion(
  p_trail extensions.geography, p_accuracies real[], p_type public.activity_type, p_on_foot boolean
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
                                     case when p_on_foot then c.vehicle_speed_on_foot_mps else c.vehicle_speed_mps end,
                                     c.vehicle_window_s * 1000, c.long_vehicle_speed_mps,
                                     c.long_vehicle_window_s * 1000, c.max_accel_mps2, c.accel_window_s * 1000) m
   where c.activity_type = p_type;
$$;

-- The flags the motion checks raise on a trail (sorted, no repeats).
create function private.motion_flags(
  p_trail extensions.geography, p_accuracies real[], p_type public.activity_type, p_on_foot boolean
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
    from private.trail_motion(p_trail, p_accuracies, p_type, p_on_foot) m;
$$;

revoke all on function private.trail_motion_checks(extensions.geography, real[], real, double precision,
  double precision, double precision, double precision, double precision, double precision, double precision,
  double precision) from public, anon, authenticated;
revoke all on function private.trail_motion(extensions.geography, real[], public.activity_type, boolean)
  from public, anon, authenticated;
revoke all on function private.motion_flags(extensions.geography, real[], public.activity_type, boolean)
  from public, anon, authenticated;

-- Upload: step 40's body plus motion_on_foot -----------------------------------------------------------------------

create or replace function private.insert_activity(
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
  cuts bigint[];
  foot_hinted boolean := false;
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
  -- Step 47: on foot = the phone hinted foot for every segment that kept fixes. Only a hint: it raises the sprint
  -- limit a little (capture_config.vehicle_speed_on_foot_mps), it never drops or flags anything.
  if p_motion is not null then
    select coalesce(bool_and(exists (
             select 1 from jsonb_array_elements(p_motion) m (e)
              where m.e ->> 'kind' = 'foot' and (m.e ->> 'segment')::numeric::integer = s.seg)), false)
      into foot_hinted
      from (select distinct p.seg from private.upload_points(p_points) p
             where not p.mocked and not (p.seg = any (vehicle_segs))) s;
  end if;

  -- Where each run of dropped fixes (mocked, or in a phone_vehicle segment) begins: capture never joins across one.
  select coalesce(array_agg(q.ts_ms order by q.ord), '{}')
    into cuts
    from (
      select p.ord, p.ts_ms, p.mocked or p.seg = any (vehicle_segs) as dropped,
             lag(p.mocked or p.seg = any (vehicle_segs)) over (order by p.ord) as prev_dropped
        from private.upload_points(p_points) p
    ) q
   where q.dropped and q.prev_dropped is not true;

  if line is null and cardinality(dropped_flags) = 0 then
    raise exception 'no segment has two fixes' using errcode = '22023';
  end if;

  return query
    insert into public.activities as a
      (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m, flags, name, note,
       trail_cuts_ms, motion_on_foot)
    values
      (caller, p_client_id, p_type, started, ended, line, accuracies, kept, coalesce(extensions.st_length(line), 0),
       dropped_flags, clean_name, clean_note, cuts, foot_hinted)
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

-- Insert trigger: step 19's body, with the on-foot hint passed to the motion checks.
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
      from unnest(new.flags || private.motion_flags(new.trail, new.accuracies_m, new.type, new.motion_on_foot)) f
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

-- Capture: the Phase A review's body, with the on-foot hint passed to the motion checks.
create or replace function private.clean_trail(p_activity_id uuid)
returns table (piece integer, geom extensions.geometry)
language sql
stable
security invoker
set search_path = ''
as $$
  with activity as (
    select a.trail, a.accuracies_m, a.type, a.trail_cuts_ms, a.motion_on_foot,
           a.trail_cuts_ms is not null
             or not (a.flags && array['mock_location', 'phone_vehicle']::public.activity_flag[]) as can_join,
           c.*
      from public.activities a
      join private.capture_config c on c.activity_type = a.type
     where a.id = p_activity_id
  ), caught as (
    select m.ord
      from activity, private.trail_motion(activity.trail, activity.accuracies_m, activity.type, activity.motion_on_foot) m
     where m.vehicle or m.impossible_accel
  ), dumped as (
    select d.path[1] as seg,
           row_number() over (order by d.path[1], d.path[2]) as ord,
           d.geom
      from activity, extensions.st_dumppoints(activity.trail::extensions.geometry) d
  ), accurate as (
    select d.seg, d.ord, d.geom, extensions.st_m(d.geom) as ts_ms,
           activity.accuracies_m[d.ord::integer]::double precision as accuracy_m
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
    select s.seg, s.ord, s.geom, s.ts_ms, s.accuracy_m
      from stepped s
     where s.in_ok or s.out_ok
  ), hops as (
    -- A hop: the step in fails, but the step from the fix before to the fix after is plausible, with no gap between
    -- them (across a gap the fix stays and the pause rules decide, as on the phone).
    select d.*,
           not private.step_ok(lag(d.geom) over w, lag(d.ts_ms) over w, d.geom, d.ts_ms,
                               activity.max_speed_mps, activity.max_jump_m)
             and private.step_ok(lag(d.geom) over w, lag(d.ts_ms) over w, lead(d.geom) over w, lead(d.ts_ms) over w,
                                 activity.max_speed_mps, activity.max_jump_m)
             and (lead(d.ts_ms) over w - lag(d.ts_ms) over w) / 1000.0 <= activity.max_gap_s as hop
      from despiked d, activity
    window w as (partition by d.seg order by d.ord)
  ), hopped as (
    -- Only a hop right after a fix that stays is dropped.
    select h.seg, h.ord, h.geom, h.ts_ms, h.accuracy_m,
           h.hop and not coalesce(lag(h.hop) over w, false) as dropped
      from hops h
    window w as (partition by h.seg order by h.ord)
  ), unhopped as (
    select h.seg, h.ord, h.geom, h.ts_ms, h.accuracy_m
      from hopped h
     where not h.dropped
  ), tally as (
    -- Running count of fixes dropped as cheating or impossible (not for accuracy: that is a GPS dropout).
    select d.ord,
           sum(case when d.ord in (select caught.ord from caught)
                      or d.ord in (select s.ord from stepped s where not (s.in_ok or s.out_ok))
                      or d.ord in (select h.ord from hopped h where h.dropped)
                    then 1 else 0 end) over (order by d.ord) as dropped_upto
      from dumped d
  ), lagged as (
    select d.*, t.dropped_upto,
           lag(d.seg) over w as prev_seg,
           lag(d.geom) over w as prev_geom,
           lag(d.ts_ms) over w as prev_ts_ms,
           lag(t.dropped_upto) over w as prev_dropped_upto
      from unhopped d
      join tally t on t.ord = d.ord
    window w as (order by d.ord)
  ), breaks as (
    select l.*,
           case
             when not private.step_ok(l.prev_geom, l.prev_ts_ms, l.geom, l.ts_ms,
                                      activity.max_speed_mps, activity.max_jump_m) then 1
             when l.prev_seg is distinct from l.seg
               or (l.ts_ms - l.prev_ts_ms) / 1000.0 > activity.max_gap_s then
               case
                 when activity.can_join
                  and l.dropped_upto = l.prev_dropped_upto
                  and extensions.st_distance(l.prev_geom::extensions.geography, l.geom::extensions.geography)
                      <= activity.pause_join_distance_m
                  and not exists (select 1 from unnest(activity.trail_cuts_ms) c (ms)
                                   where c.ms > l.prev_ts_ms and c.ms < l.ts_ms)
                 then 0
                 else 1
               end
             else 0
           end as brk
      from lagged l, activity
  ), pieces as (
    select b.*, sum(b.brk) over (order by b.ord)::integer as piece
      from breaks b
  ), lines as (
    select p.piece,
           private.jitter_free_line(
             array_agg(p.geom order by p.ord),
             array_agg(least(greatest(p.accuracy_m, activity.jitter_min_radius_m), activity.jitter_max_radius_m)
                       order by p.ord),
             activity.min_piece_points
           ) as geom
      from pieces p, activity
     group by p.piece, activity.min_piece_points
  )
  select l.piece, l.geom
    from lines l, activity
   where l.geom is not null
     and (select sum(extensions.st_length(x.geom::extensions.geography)) from lines x)
         >= activity.min_capture_distance_m;
$$;

drop function private.motion_flags(extensions.geography, real[], public.activity_type);
drop function private.trail_motion(extensions.geography, real[], public.activity_type);
drop function private.trail_motion_checks(extensions.geography, real[], real, double precision, double precision,
  double precision, double precision, double precision, double precision);
