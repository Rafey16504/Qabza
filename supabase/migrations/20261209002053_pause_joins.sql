-- Step 40: a pause or a short GPS gap no longer breaks a loop. clean_trail used to start a new piece on every pause
-- (segment change) and every gap over max_gap_s, and loops are found one piece at a time, so a loop with a pause in it
-- never closed. Now a break made by a pause or a gap is joined when the player resumes within pause_join_distance_m of
-- where they stopped (owner's rule, 2026-12-09: 30 m). A break is never joined across fixes dropped as cheating or
-- impossible: vehicle travel or impossible acceleration (trail_motion), impossible steps (the spike / step check), and
-- mocked fixes or phone_vehicle segments dropped at upload, which the stored trail can't show, so upload now records
-- where each of those runs began (activities.trail_cuts_ms). Fixes dropped for poor accuracy are a GPS dropout and
-- don't stop a join. game-design.md §2.

alter table private.capture_config
  -- A pause or gap whose end and resume fixes are at most this far apart is joined with a straight line.
  add column pause_join_distance_m double precision not null default 30 check (pause_join_distance_m >= 0);

alter table private.capture_config alter column pause_join_distance_m drop default;

comment on table private.capture_config is
  'Corridor, loop and join capture tuning per activity type (game-design.md §2).';

-- Null on rows stored before step 40 (their cuts are unknown: those with upload drops never join) and once the raw
-- trail expires. Owner-readable like the rest of the row; only insert_activity writes it.
alter table public.activities add column trail_cuts_ms bigint[];
alter table public.activities alter column trail_cuts_ms set default '{}';

comment on column public.activities.trail_cuts_ms is
  'Times (ms) where runs of fixes dropped at upload (mocked, phone_vehicle) began: capture never joins across them.';

-- Upload: step 19's body plus the cut times ------------------------------------------------------------------------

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
       trail_cuts_ms)
    values
      (caller, p_client_id, p_type, started, ended, line, accuracies, kept, coalesce(extensions.st_length(line), 0),
       dropped_flags, clean_name, clean_note, cuts)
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

-- Capture: joins -----------------------------------------------------------------------------------------------------

-- Step 15's body, except where a piece breaks. A break is a segment change (pause), a gap over max_gap_s, or an
-- impossible step. A pause or gap is joined (no break) when:
--   - the step across it is possible (step_ok) and at most pause_join_distance_m long;
--   - no fix between the two was dropped by the motion checks or the spike / step check (tally.dropped_upto);
--   - no upload cut lies between their times, and the activity's cuts are known (or it had no upload drops).
create or replace function private.clean_trail(p_activity_id uuid)
returns table (piece integer, geom extensions.geometry)
language sql
stable
security invoker
set search_path = ''
as $$
  with activity as (
    select a.trail, a.accuracies_m, a.type, a.trail_cuts_ms,
           a.trail_cuts_ms is not null
             or not (a.flags && array['mock_location', 'phone_vehicle']::public.activity_flag[]) as can_join,
           c.*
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
  ), tally as (
    -- Running count of fixes dropped as cheating or impossible (not for accuracy: that is a GPS dropout).
    select d.ord,
           sum(case when d.ord in (select caught.ord from caught)
                      or d.ord in (select s.ord from stepped s where not (s.in_ok or s.out_ok))
                    then 1 else 0 end) over (order by d.ord) as dropped_upto
      from dumped d
  ), lagged as (
    select d.*, t.dropped_upto,
           lag(d.seg) over w as prev_seg,
           lag(d.geom) over w as prev_geom,
           lag(d.ts_ms) over w as prev_ts_ms,
           lag(t.dropped_upto) over w as prev_dropped_upto
      from despiked d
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
  )
  select p.piece, extensions.st_makeline(p.geom order by p.ord)
    from pieces p, activity
   group by p.piece, activity.min_piece_points
  having count(*) >= activity.min_piece_points;
$$;

-- Retention: the cut times go with the raw trail (step 14's body plus trail_cuts_ms) ---------------------------------

create or replace function private.expire_raw_trails(p_batch integer default 5000)
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  expired integer;
begin
  update public.activities a
     set trail = null, accuracies_m = null, trail_cuts_ms = null
   where a.id in (
           select o.id
             from public.activities o
            where o.trail is not null
              and o.ended_at < now() - make_interval(days => (select c.raw_trail_retention_days
                                                                 from private.privacy_config c))
              and not exists (select 1 from private.capture_jobs j where j.activity_id = o.id)
            order by o.ended_at
            limit p_batch
            for update skip locked
         );
  get diagnostics expired = row_count;
  return expired;
end;
$$;
