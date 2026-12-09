-- Step 41 (game-design.md §2): a closed loop earns the loop, not the strip outside it.
-- Until now capture was corridor ∪ loops, so every loop also got the corridor's outer 10 m strip around it. Now:
--   - a loop (any size, min_loop_area_m2 stays 0) earns the area it encloses and nothing outside it;
--   - trail that belongs to no loop (the way to and from it, spurs) keeps its corridor. "Belongs to a loop" = within
--     corridor_half_width_m of a loop: the line along a loop sits on its edge (the loop is grown back to the line),
--     and laps drifting a few metres outside it stay within that distance, so laps don't grow a ring outside the loop.
--     A tail's corridor therefore stops ~one half-width from the loop, its round end meeting the loop's edge.
--   - The maths lives once in private.capture_area (lines + their loops → area), used by capture and by
--     project_route_capture. Privacy zones are cut from the finished area, never before (a zone-cut loop edge isn't
--     the trail, so it mustn't trim tails).
--   - project_route_capture also applies min_capture_distance_m (step 26b-4 item 10): a drawn route under it projects
--     nothing, like a recording that short.
-- Territory already captured is unchanged; a re-run (private.requeue_capture) uses the new rule.

-- The area a set of lines earns, given the loops they enclose (4326, null when there is nothing): every loop, plus the
-- corridor of the parts of the lines farther than the half-width from any loop.
create function private.capture_area(
  p_lines extensions.geometry,
  p_loops extensions.geometry,
  p_half_width_m double precision
)
returns extensions.geometry
language plpgsql
immutable
parallel safe
security invoker
set search_path = ''
as $$
declare
  tails extensions.geometry;
begin
  if p_lines is null or extensions.st_isempty(p_lines) then
    return p_loops;
  end if;
  if p_loops is null or extensions.st_isempty(p_loops) then
    return private.line_corridor(p_lines, p_half_width_m);
  end if;
  tails := extensions.st_difference(
    p_lines,
    extensions.st_buffer(p_loops::extensions.geography, p_half_width_m)::extensions.geometry
  );
  if tails is null or extensions.st_isempty(tails) then
    return p_loops;
  end if;
  return extensions.st_makevalid(extensions.st_union(p_loops, private.line_corridor(tails, p_half_width_m)));
end;
$$;

revoke all on function private.capture_area(extensions.geometry, extensions.geometry, double precision)
  from public, anon, authenticated;

-- One activity's capture area and loops, both with the owner's zones cut out. clean_trail runs once.
create function private.trail_capture(p_activity_id uuid)
returns table (area extensions.geometry, loops extensions.geometry)
language sql
stable
security invoker
set search_path = ''
as $$
  with cfg as (
    select c.*
      from public.activities a
      join private.capture_config c on c.activity_type = a.type
     where a.id = p_activity_id
  ), pieces as materialized (
    select t.geom from private.clean_trail(p_activity_id) t
  ), raw as (
    select extensions.st_collect(p.geom) as lines,
           extensions.st_makevalid(extensions.st_union(
             private.line_loops(p.geom, cfg.loop_close_distance_m, cfg.min_loop_area_m2)
           )) as loops,
           cfg.corridor_half_width_m as half_m
      from pieces p cross join cfg
     group by cfg.corridor_half_width_m
  )
  select private.without_zones(p_activity_id, private.capture_area(raw.lines, raw.loops, raw.half_m)),
         private.without_zones(p_activity_id, raw.loops)
    from raw
  union all
  select null, null where not exists (select 1 from pieces);
$$;

revoke all on function private.trail_capture(uuid) from public, anon, authenticated;

-- Step 23's capture_cells with the area from trail_capture. Otherwise unchanged and still idempotent.
create or replace function private.capture_cells(p_activity_id uuid)
returns table (captured integer, kept integer, taken integer, too_late integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  area extensions.geometry;
  loops extensions.geometry;
  cxs integer[];
  cys integer[];
  prev_cxs integer[];
  prev_cys integer[];
  prev_outcomes private.capture_outcome[];
  prev_from uuid[];
begin
  -- Serialise re-runs of the same activity.
  perform 1 from public.activities a where a.id = p_activity_id for update;
  if not found then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;

  select tc.area, tc.loops into area, loops from private.trail_capture(p_activity_id) tc;

  select coalesce(array_agg(c.cx), '{}'), coalesce(array_agg(c.cy), '{}') into cxs, cys
    from private.area_cells(area) c;

  update public.activities a
     set loop_area_m2 = coalesce(extensions.st_area(loops::extensions.geography), 0)
   where a.id = p_activity_id;

  with d as (
    delete from private.activity_captures ac where ac.activity_id = p_activity_id
    returning ac.cx, ac.cy, ac.outcome, ac.from_owner_id
  )
  select array_agg(d.cx), array_agg(d.cy), array_agg(d.outcome), array_agg(d.from_owner_id)
    into prev_cxs, prev_cys, prev_outcomes, prev_from
    from d;

  -- On a re-run, a cell this activity can't change (it holds the claim, or a newer one does) keeps the outcome its
  -- earlier run recorded, so its result is stable even if newer activities took cells from it since.
  insert into private.activity_captures (activity_id, cx, cy, outcome, from_owner_id)
  select p_activity_id, prev.cx, prev.cy, prev.outcome, prev.from_owner_id
    from unnest(prev_cxs, prev_cys, prev_outcomes, prev_from) as prev (cx, cy, outcome, from_owner_id)
    join unnest(cxs, cys) as cv (cx, cy) on cv.cx = prev.cx and cv.cy = prev.cy
    join public.cells cl on cl.cx = prev.cx and cl.cy = prev.cy
    join public.activities a on a.id = p_activity_id
   where not private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id);

  -- Contest before keep: cells taken here are the player's own by the time keep_own_cells runs, and the first
  -- recorded outcome for a cell stands.
  insert into private.activity_captures (activity_id, cx, cy, outcome, from_owner_id)
  select p_activity_id, r.cx, r.cy, case when r.won then 'taken' else 'too_late' end::private.capture_outcome,
         case when r.won then r.from_owner_id end
    from private.contest_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, r.cx, r.cy, 'kept'
    from private.keep_own_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, r.cx, r.cy, 'captured'
    from private.claim_unclaimed_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  return query
    select (count(*) filter (where ac.outcome = 'captured'))::integer,
           (count(*) filter (where ac.outcome = 'kept'))::integer,
           (count(*) filter (where ac.outcome = 'taken'))::integer,
           (count(*) filter (where ac.outcome = 'too_late'))::integer
      from private.activity_captures ac
     where ac.activity_id = p_activity_id;
end;
$$;

-- Step 21's projection with capture's area rule and its minimum distance: a route under min_capture_distance_m
-- projects nothing and closes no loop.
create or replace function private.project_route_capture(p_path jsonb, p_activity_type public.activity_type)
returns table (
  distance_m double precision,
  covered_m2 double precision,
  new_m2 double precision,
  taken_m2 double precision,
  mine_m2 double precision,
  loop_area_m2 double precision,
  loop_closed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  cfg private.capture_config;
  line extensions.geometry;
  length_m double precision;
  zones extensions.geometry;
  loops extensions.geometry;
  earned_loops extensions.geometry;
  area extensions.geometry;
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  line := private.route_line(p_path);
  length_m := extensions.st_length(line::extensions.geography);
  select * into strict cfg from private.capture_config c where c.activity_type = coalesce(p_activity_type, 'walk');
  if length_m >= cfg.min_capture_distance_m then
    zones := private.zone_area(caller);
    loops := private.line_loops(line, cfg.loop_close_distance_m, cfg.min_loop_area_m2);
    area := private.capture_area(line, loops, cfg.corridor_half_width_m);
    earned_loops := loops;
    if zones is not null then
      area := extensions.st_makevalid(extensions.st_difference(area, zones));
      if loops is not null then
        earned_loops := extensions.st_makevalid(extensions.st_difference(loops, zones));
      end if;
    end if;
  end if;

  return query
    with covered as (
      select c.owner_id
        from private.area_cells(area) ac
        left join public.cells c on c.cx = ac.cx and c.cy = ac.cy
    )
    select length_m,
           count(*) * cell_m2,
           count(*) filter (where cv.owner_id is null) * cell_m2,
           count(*) filter (where cv.owner_id <> caller) * cell_m2,
           count(*) filter (where cv.owner_id = caller) * cell_m2,
           coalesce(extensions.st_area(earned_loops::extensions.geography), 0),
           loops is not null
      from covered cv;
end;
$$;
