-- Phase A review (owner, 2026-12-10): one GPS fix that jumps the line forward no longer splits the trail. A fix whose
-- step in is too fast or too long (step_ok fails) used to start a new piece unless its step out failed too (a spike),
-- so a real loop with one such jump never closed: a 10 m GPS jump at walking pace was enough. Now the fast fix is
-- dropped when the fix after it is a plausible step from the fix before it, and the piece goes on (game-design.md §2).
-- Only one fix at a time: a fix right after a dropped one is never dropped this way, so two jumps in a row (or a
-- drive) still split. Like spikes, these drops count as dropped fixes, so a pause across one is never joined.
-- The phone mirrors it in claimEstimate.ts (a too-fast fix is held until the next one decides).

-- Step 26b-4 item 10's body, with `hopped` / `unhopped` between `despiked` and `lagged` and the hops in `tally`.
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
