-- Step 26b-4 item 10: standing still claimed land. A 1:41 recording without moving (10 m of GPS jitter) became a 20 m
-- wide corridor of 400 m², taken partly from other players. Two rules (game-design.md §2):
--   - a fix within its accuracy radius of the last kept fix is jitter and doesn't extend the trail (the radius is the
--     fix's reported accuracy, at least jitter_min_radius_m so a phone claiming 1 m still drops jitter, at most
--     jitter_max_radius_m so poor fixes don't flatten corners);
--   - an activity whose cleaned trail is shorter than min_capture_distance_m captures nothing (the inbox already calls
--     covering nothing "too_short").
-- Both run inside private.clean_trail after the pieces are decided, so step 40's pause joins see every fix as before.
-- The phone mirrors them in claimEstimate.ts (recorderConfig.jitter*RadiusM, minClaimDistanceM).

alter table private.capture_config
  -- Jitter radius bounds: the radius is the fix's accuracy clamped to [min, max].
  add column jitter_min_radius_m double precision not null default 5 check (jitter_min_radius_m >= 0),
  add column jitter_max_radius_m double precision not null default 15,
  -- An activity whose cleaned trail is shorter than this earns nothing.
  add column min_capture_distance_m double precision not null default 50 check (min_capture_distance_m >= 0),
  add constraint capture_config_jitter_radius_check check (jitter_max_radius_m >= jitter_min_radius_m);

alter table private.capture_config
  alter column jitter_min_radius_m drop default,
  alter column jitter_max_radius_m drop default,
  alter column min_capture_distance_m drop default;

comment on table private.capture_config is
  'Corridor, loop, join, jitter and minimum-distance capture tuning per activity type (game-design.md §2).';

-- The line through the points that aren't jitter: the first, then each one at least its radius from the last kept
-- one. Sequential by nature (each decision depends on the last kept point), so a loop: FOREACH walks the geometry
-- array once, and appending to a local array is done in place, so it stays linear in the number of fixes. Null when
-- fewer than p_min_points are kept.
create function private.jitter_free_line(
  p_points extensions.geometry[],
  p_radii_m double precision[],
  p_min_points integer
)
returns extensions.geometry
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  point extensions.geometry;
  kept extensions.geometry[] := '{}';
  last_kept extensions.geography;
  here extensions.geography;
  i integer := 0;
begin
  foreach point in array coalesce(p_points, '{}') loop
    i := i + 1;
    here := point::extensions.geography;
    if last_kept is null or extensions.st_distance(last_kept, here) >= p_radii_m[i] then
      last_kept := here;
      kept := array_append(kept, point);
    end if;
  end loop;
  if cardinality(kept) < greatest(p_min_points, 2) then
    return null;
  end if;
  return extensions.st_makeline(kept);
end;
$$;

revoke all on function private.jitter_free_line(extensions.geometry[], double precision[], integer)
  from public, anon, authenticated;

-- Step 40's body (pieces, joins) unchanged up to `pieces`; then jitter is dropped inside each piece, short pieces go,
-- and nothing is returned when the kept pieces add up to less than min_capture_distance_m.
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
