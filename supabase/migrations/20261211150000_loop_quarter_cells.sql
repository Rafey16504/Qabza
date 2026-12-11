-- Phase B device check (owner, 2026-12-11; game-design.md §2): a loop takes every square it covers by at least a quarter, not only the ones
-- whose centre it encloses. On the 10 m grid the centre rule left notches of other players' land (squares 41-48% inside)
-- between the line walked and the player's border; now at most ~2.5 m of a square stays inside the line.
--   - private.loop_cells(loops, zones) is the one place that turns loops into cells: centre inside (as before) or
--     at least private.loop_cell_min_share() of the square covered. Corridor and link cells keep the centre rule.
--   - A square whose centre lies in a privacy zone is never claimed, however much of it the loop covers outside it.
--   - activities.loop_area_m2 is now those cells' area, so "Enclosed by loops" and "Covered in total" count alike.
--   - project_route_capture uses the same cells. Territory already captured is unchanged; a re-run
--     (private.requeue_capture) uses the new rule.

create function private.loop_cell_min_share()
returns double precision
language sql
immutable
parallel safe
set search_path = ''
as $$ select 0.25::double precision; $$;

-- The cells a set of loops (4326, zones already cut out) takes. p_zones = the owner's zones (4326) or null.
create function private.loop_cells(p_loops extensions.geometry, p_zones extensions.geometry)
returns table (cx integer, cy integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with size as (
    select private.grid_cell_size_m() as m, private.grid_srid() as srid
  ), shape as materialized (
    select extensions.st_transform(p_loops, size.srid) as g from size
  ), inside as materialized (
    select c.cx, c.cy from private.area_cells(p_loops) c
  ), edge as (
    -- Only squares the outline runs through can be partly covered.
    select distinct x, y
      from shape, size,
           extensions.st_dump(extensions.st_boundary(shape.g)) ring,
           extensions.st_subdivide(ring.geom, 64) piece,
           generate_series(floor(extensions.st_xmin(piece) / size.m)::integer,
                           floor(extensions.st_xmax(piece) / size.m)::integer) x,
           generate_series(floor(extensions.st_ymin(piece) / size.m)::integer,
                           floor(extensions.st_ymax(piece) / size.m)::integer) y
     where extensions.st_intersects(
             piece,
             extensions.st_makeenvelope(x * size.m, y * size.m, (x + 1) * size.m, (y + 1) * size.m, size.srid)
           )
  ), partial as materialized (
    select e.x, e.y,
           extensions.st_makeenvelope(e.x * size.m, e.y * size.m, (e.x + 1) * size.m, (e.y + 1) * size.m, size.srid) as sq
      from edge e cross join size
     where not exists (select 1 from inside i where i.cx = e.x and i.cy = e.y)
  ), parts as materialized (
    select extensions.st_subdivide(shape.g, 128) as g from shape
  ), covered as (
    select p.x, p.y
      from partial p
      cross join size
      join parts on parts.g operator(extensions.&&) p.sq
     group by p.x, p.y, size.m
    having sum(extensions.st_area(extensions.st_intersection(parts.g, p.sq)))
             >= private.loop_cell_min_share() * size.m * size.m
  )
  select i.cx, i.cy from inside i
  union all
  select c.x, c.y
    from covered c cross join size
   where p_zones is null
      or not extensions.st_intersects(
           p_zones,
           extensions.st_transform(
             extensions.st_setsrid(extensions.st_makepoint((c.x + 0.5) * size.m, (c.y + 0.5) * size.m), size.srid),
             4326
           )
         );
$$;

-- Step 41's cells, the loops' by loop_cells; loop_area_m2 is their area.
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
  zones extensions.geometry;
  loop_cells integer;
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

  select private.zone_area(a.owner_id) into zones from public.activities a where a.id = p_activity_id;

  with lc as materialized (
    select l.cx, l.cy from private.loop_cells(loops, zones) l
  ), c as (
    select ac.cx, ac.cy from private.area_cells(area) ac
    union
    select lc.cx, lc.cy from lc
  )
  select coalesce(array_agg(c.cx), '{}'), coalesce(array_agg(c.cy), '{}'), (select count(*) from lc)
    into cxs, cys, loop_cells
    from c;

  update public.activities a
     set loop_area_m2 = loop_cells * private.grid_cell_size_m() ^ 2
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

-- Step 54's projection, with the same cells.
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
    with lc as materialized (
      select l.cx, l.cy from private.loop_cells(earned_loops, zones) l
    ), covered as (
      select c.owner_id
        from (
          select a.cx, a.cy from private.area_cells(area) a
          union
          select lc.cx, lc.cy from lc
        ) ac
        left join public.cells c on c.cx = ac.cx and c.cy = ac.cy
    )
    select length_m,
           count(*) * cell_m2,
           count(*) filter (where cv.owner_id is null) * cell_m2,
           count(*) filter (where cv.owner_id <> caller) * cell_m2,
           count(*) filter (where cv.owner_id = caller) * cell_m2,
           (select count(*) from lc) * cell_m2,
           loops is not null
      from covered cv;
end;
$$;

revoke all on function private.loop_cell_min_share() from public, anon, authenticated;
revoke all on function private.loop_cells(extensions.geometry, extensions.geometry) from public, anon, authenticated;
