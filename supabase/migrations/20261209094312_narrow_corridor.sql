-- Step 54 (game-design.md §2, owner 2026-12-09): the trail corridor is about 10 m wide: 5.5 m each side, one width for
-- every activity type (it was 10 m each side). The cell rule is unchanged (a 10 m cell counts when its centre is
-- inside). Why 5.5 and not 5: a 10 m band along a grid row can fall between two rows of cell centres and claim a
-- broken line; any 11 m band holds a row of centres, so a trail claims one strip (a diagonal one a staircase of cells
-- meeting at corners, which the territory smoothing draws as one shape).
-- Everything reads capture_config.corridor_half_width_m, so it follows: capture_area, project_route_capture, the
-- worker's lock and the territory rebuild margins.
-- Step 41's "trail on a loop" distance was the half-width (10 m). At 5.5 m, laps drifting 6–8 m outside the innermost
-- lap would grow a ring of corridor around the loop again, so "on a loop" gets its own distance: half the loop closing
-- distance (10 m, the band the loop is grown back by). A tail then stops 10 m from the loop, so each tail end left at
-- that edge is joined to the loop by its shortest line, and the tail's corridor still meets the loop.
-- Territory already captured is unchanged; a re-run (private.requeue_capture) uses the new width.
update private.capture_config set corridor_half_width_m = 5.5;

-- The area a set of lines earns, given the loops they enclose (4326, null when there is nothing): every loop, plus the
-- corridor of the parts of the lines farther than p_on_loop_m from any loop (tails), each tail end at that edge joined
-- to the loop.
create function private.capture_area(
  p_lines extensions.geometry,
  p_loops extensions.geometry,
  p_half_width_m double precision,
  p_on_loop_m double precision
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
  links extensions.geometry;
begin
  if p_lines is null or extensions.st_isempty(p_lines) then
    return p_loops;
  end if;
  if p_loops is null or extensions.st_isempty(p_loops) then
    return private.line_corridor(p_lines, p_half_width_m);
  end if;
  tails := extensions.st_difference(
    p_lines,
    extensions.st_buffer(p_loops::extensions.geography, p_on_loop_m)::extensions.geometry
  );
  if tails is null or extensions.st_isempty(tails) then
    return p_loops;
  end if;
  -- 1 m of slack for the geography buffer's polygon approximation.
  select extensions.st_collect(extensions.st_shortestline(e.p, p_loops)) into links
    from (
      select extensions.st_startpoint(d.geom) as p from extensions.st_dump(tails) d
      union all
      select extensions.st_endpoint(d.geom) from extensions.st_dump(tails) d
    ) e
   where extensions.st_dwithin(e.p::extensions.geography, p_loops::extensions.geography, p_on_loop_m + 1);
  return extensions.st_makevalid(extensions.st_union(
    p_loops,
    private.line_corridor(coalesce(extensions.st_collect(tails, links), tails), p_half_width_m)
  ));
end;
$$;

revoke all on function private.capture_area(extensions.geometry, extensions.geometry, double precision, double precision)
  from public, anon, authenticated;

create or replace function private.trail_capture(p_activity_id uuid)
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
           cfg.corridor_half_width_m as half_m,
           cfg.loop_close_distance_m / 2 as on_loop_m
      from pieces p cross join cfg
     group by cfg.corridor_half_width_m, cfg.loop_close_distance_m
  )
  select private.without_zones(p_activity_id, private.capture_area(raw.lines, raw.loops, raw.half_m, raw.on_loop_m)),
         private.without_zones(p_activity_id, raw.loops)
    from raw
  union all
  select null, null where not exists (select 1 from pieces);
$$;

-- Step 41's projection, calling the new capture_area.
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
    area := private.capture_area(line, loops, cfg.corridor_half_width_m, cfg.loop_close_distance_m / 2);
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

drop function private.capture_area(extensions.geometry, extensions.geometry, double precision);
