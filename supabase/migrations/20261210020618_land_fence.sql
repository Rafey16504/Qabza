-- Step 44 (game-design.md §2, owner 2026-12-10): an activity closes a loop against land its player already holds. The
-- player's cells within fence_reach_m (1 km) of the new trail, the new trail's own capture area, and a short link from
-- each trail end within pause_join_distance_m (30 m) of that land form a fence; every hole the fence has that neither
-- the land nor the trail had on its own is enclosed and claimed by the new activity, at its time, like a loop (most
-- recent claim wins, so rival cells inside are taken). This also finishes a loop left open by an earlier activity: its
-- trail is the player's land by then.
-- Fence cells are the ones the player holds when the capture runs, except cells this activity won (captured or took)
-- on an earlier run, so a re-run sees the same fence and the enclosed cells it claimed don't fill their own hole. A rival's take
-- breaks the fence; privacy zones hold no cells and no trail, so a zone on the fence line breaks it too, and a zone
-- inside the hole is cut out afterwards as usual.
-- The worker locks and waits for earlier nearby jobs over the reach as well, since the fence reads and the enclosure
-- writes cells up to that far from the trail.

alter table private.capture_config
  add column fence_reach_m double precision not null default 1000 check (fence_reach_m >= 0);
alter table private.capture_config alter column fence_reach_m drop default;

-- The holes of a polygon (any SRID, null when it has none).
create function private.polygon_holes(p_area extensions.geometry)
returns extensions.geometry
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  select extensions.st_union(extensions.st_makepolygon(extensions.st_interiorringn(d.geom, n)))
    from extensions.st_dump(p_area) d,
         generate_series(1, coalesce(extensions.st_numinteriorrings(d.geom), 0)) n
   where extensions.geometrytype(d.geom) = 'POLYGON';
$$;

-- What an activity encloses with its player's land: the enclosed area and the corridor of the links from trail ends
-- to that land that touch it (4326 each, null when nothing is enclosed). p_lines = the cleaned trail, p_area = its
-- capture area (before zones).
create function private.land_enclosure(
  p_activity_id uuid,
  p_lines extensions.geometry,
  p_area extensions.geometry,
  p_half_width_m double precision,
  p_join_m double precision,
  p_reach_m double precision
)
returns table (enclosed extensions.geometry, links extensions.geometry)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  srid integer := private.grid_srid();
  size double precision := private.grid_cell_size_m();
  owner uuid;
  reach extensions.geometry;
  land extensions.geometry;
  trail_area extensions.geometry;
  link_area extensions.geometry;
  holes extensions.geometry;
  old_holes extensions.geometry;
begin
  enclosed := null;
  links := null;
  if p_lines is null or extensions.st_isempty(p_lines) or p_area is null or p_reach_m <= 0 then
    return next;
    return;
  end if;
  select a.owner_id into strict owner from public.activities a where a.id = p_activity_id;
  reach := extensions.st_transform(
    extensions.st_buffer(p_lines::extensions.geography, p_reach_m)::extensions.geometry, srid
  );

  -- Each cell a square grown by 0.5 m, so cells meeting only at a corner still join into one fence.
  select extensions.st_union(extensions.st_expand(
           extensions.st_makeenvelope(c.cx * size, c.cy * size, (c.cx + 1) * size, (c.cy + 1) * size, srid), 0.5
         ))
    into land
    from public.cells c
   where c.owner_id = owner
     and c.cx between floor(extensions.st_xmin(reach) / size)::integer and floor(extensions.st_xmax(reach) / size)::integer
     and c.cy between floor(extensions.st_ymin(reach) / size)::integer and floor(extensions.st_ymax(reach) / size)::integer
     and extensions.st_intersects(
           reach,
           extensions.st_setsrid(extensions.st_makepoint((c.cx + 0.5) * size, (c.cy + 0.5) * size), srid)
         )
     and not exists (
           select 1 from private.activity_captures ac
            where ac.activity_id = p_activity_id and ac.cx = c.cx and ac.cy = c.cy
              and ac.outcome in ('captured', 'taken')
         );
  if land is null then
    return next;
    return;
  end if;

  trail_area := extensions.st_transform(p_area, srid);

  -- Links: from each piece end off the land to the nearest land, when that is at most p_join_m (geography metres).
  select extensions.st_transform(
           private.line_corridor(extensions.st_collect(extensions.st_transform(l.line, 4326)), p_half_width_m), srid
         )
    into link_area
    from (
      select extensions.st_shortestline(extensions.st_transform(e.p, srid), land) as line
        from (
          select extensions.st_startpoint(d.geom) as p from extensions.st_dump(p_lines) d
          union all
          select extensions.st_endpoint(d.geom) from extensions.st_dump(p_lines) d
        ) e
    ) l
   where extensions.st_length(l.line) > 0
     and extensions.st_length(extensions.st_transform(l.line, 4326)::extensions.geography) <= p_join_m;

  holes := private.polygon_holes(extensions.st_union(array[land, trail_area, link_area]));
  if holes is null then
    return next;
    return;
  end if;
  old_holes := extensions.st_union(array[private.polygon_holes(land), private.polygon_holes(trail_area)]);
  if old_holes is not null then
    holes := extensions.st_difference(holes, old_holes);
  end if;
  holes := extensions.st_collectionextract(extensions.st_makevalid(holes), 3);
  if holes is null or extensions.st_isempty(holes) then
    return next;
    return;
  end if;

  enclosed := extensions.st_transform(holes, 4326);
  -- Only links on the fence of an enclosure are claimed (a 30 m link that encloses nothing earns nothing).
  if link_area is not null then
    select extensions.st_transform(extensions.st_union(d.geom), 4326)
      into links
      from extensions.st_dump(link_area) d
     where extensions.st_dwithin(d.geom, holes, 1);
  end if;
  return next;
end;
$$;

-- Step 54's trail_capture with the land enclosure: the area gains the enclosed holes and their links, and the
-- enclosed area counts as loop area (activities.loop_area_m2).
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
           cfg.loop_close_distance_m / 2 as on_loop_m,
           cfg.pause_join_distance_m as join_m,
           cfg.fence_reach_m as reach_m
      from pieces p cross join cfg
     group by cfg.corridor_half_width_m, cfg.loop_close_distance_m, cfg.pause_join_distance_m, cfg.fence_reach_m
  ), cap as materialized (
    select raw.*, private.capture_area(raw.lines, raw.loops, raw.half_m, raw.on_loop_m) as area from raw
  ), fenced as (
    select cap.*, le.enclosed, le.links
      from cap
      cross join lateral private.land_enclosure(p_activity_id, cap.lines, cap.area, cap.half_m, cap.join_m, cap.reach_m) le
  )
  select private.without_zones(p_activity_id,
           case when f.enclosed is null then f.area
                else extensions.st_makevalid(extensions.st_union(array[f.area, f.enclosed, f.links])) end),
         private.without_zones(p_activity_id,
           case when f.enclosed is null then f.loops
                else extensions.st_makevalid(extensions.st_union(array[f.loops, f.enclosed])) end)
    from fenced f
  union all
  select null, null where not exists (select 1 from pieces);
$$;

-- Step 12's region lock (via step 14's wrapper), the box also grown by the fence reach: an enclosure's cells (and
-- the tiles rebuilt around them) can lie that far from the trail.
create or replace function private.try_lock_trail_regions(p_activity_id uuid)
returns boolean
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cfg private.capture_worker_config;
  box extensions.geometry;
  x0 integer;
  x1 integer;
  y0 integer;
  y1 integer;
  rx integer;
  ry integer;
begin
  select * into strict cfg from private.capture_worker_config;
  select extensions.st_expand(
           extensions.st_transform(a.trail::extensions.geometry, private.grid_srid()),
           (select max(c.corridor_half_width_m) + max(c.fence_reach_m) from private.capture_config c)
             + private.grid_cell_size_m()
             + (select t.margin_m from private.territory_config t)
         )
    into box
    from public.activities a
   where a.id = p_activity_id;
  if box is null then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;

  x0 := floor(extensions.st_xmin(box) / cfg.region_size_m);
  x1 := floor(extensions.st_xmax(box) / cfg.region_size_m);
  y0 := floor(extensions.st_ymin(box) / cfg.region_size_m);
  y1 := floor(extensions.st_ymax(box) / cfg.region_size_m);

  if (x1 - x0 + 1)::bigint * (y1 - y0 + 1) > cfg.max_region_locks then
    return pg_catalog.pg_try_advisory_xact_lock(private.capture_region_key(null, null));
  end if;

  if not pg_catalog.pg_try_advisory_xact_lock_shared(private.capture_region_key(null, null)) then
    return false;
  end if;
  for rx in x0 .. x1 loop
    for ry in y0 .. y1 loop
      if not pg_catalog.pg_try_advisory_xact_lock(private.capture_region_key(rx, ry)) then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

-- Step 11's job runner; an earlier queued job now holds this one back when its trail is within the overlap margin
-- plus the fence reach (it can change the land this one's fence is made of).
create or replace function private.process_capture_job(p_activity_id uuid)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cfg private.capture_worker_config;
  job private.capture_jobs;
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
  reach_m double precision := (select max(c.fence_reach_m) from private.capture_config c);
  res record;
begin
  select * into strict cfg from private.capture_worker_config;
  select * into job from private.capture_jobs j where j.activity_id = p_activity_id for update;
  if not found then
    return 'gone';
  end if;
  if job.attempts > cfg.max_attempts then
    return private.fail_capture_job(p_activity_id, 'abandoned');
  end if;

  if exists (
       select 1
         from private.capture_jobs e
         join public.activities ea on ea.id = e.activity_id
         join public.activities me on me.id = p_activity_id
        where (e.ended_at, e.activity_id) < (job.ended_at, job.activity_id)
          and extensions.st_dwithin(ea.trail, me.trail, cfg.overlap_margin_m + reach_m, false)
     )
     or not private.try_lock_capture_regions(p_activity_id) then
    update private.capture_jobs j
       set attempts = greatest(j.attempts - 1, 0), lease_until = null
     where j.activity_id = p_activity_id;
    update public.activities a set status = 'pending' where a.id = p_activity_id;
    return 'deferred';
  end if;

  select * into strict res from private.capture_activity(p_activity_id);

  insert into public.capture_results as r
    (activity_id, owner_id, status, covered_m2, new_m2, taken_m2, too_late_m2, loop_area_m2, processed_at)
  select a.id, a.owner_id, 'done',
         (res.captured + res.kept + res.taken + res.too_late) * cell_m2, res.captured * cell_m2,
         res.taken * cell_m2, res.too_late * cell_m2, a.loop_area_m2, now()
    from public.activities a
   where a.id = p_activity_id
  on conflict (activity_id) do update
    set status = excluded.status, covered_m2 = excluded.covered_m2, new_m2 = excluded.new_m2,
        taken_m2 = excluded.taken_m2, too_late_m2 = excluded.too_late_m2, loop_area_m2 = excluded.loop_area_m2,
        processed_at = excluded.processed_at;

  update public.activities a set status = 'done' where a.id = p_activity_id;
  delete from private.capture_jobs j where j.activity_id = p_activity_id;
  return 'done';
end;
$$;

-- The phone's live estimate mirrors the fence, so it needs the player's own cells around them: one row of grid
-- coordinates (two arrays, so the API's row limit doesn't cut it) within p_radius_m (at most 3 km) of a point. Security
-- invoker: cells are owner-read under RLS; the owner check is repeated so the owner index is used.
create function public.my_cells_near(p_lat double precision, p_lng double precision, p_radius_m double precision)
returns table (cx integer[], cy integer[])
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  size double precision := private.grid_cell_size_m();
  box extensions.geometry;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -85 and 85 or p_lng not between -180 and 180
     or p_radius_m is null or p_radius_m <= 0 or p_radius_m > 3000 then
    raise exception 'bad point or radius' using errcode = '22023';
  end if;
  box := extensions.st_transform(
    extensions.st_buffer(extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_radius_m)::extensions.geometry,
    private.grid_srid()
  );
  return query
    select coalesce(array_agg(c.cx order by c.cx, c.cy), '{}'), coalesce(array_agg(c.cy order by c.cx, c.cy), '{}')
      from public.cells c
     where c.owner_id = caller
       and c.cx between floor(extensions.st_xmin(box) / size)::integer and floor(extensions.st_xmax(box) / size)::integer
       and c.cy between floor(extensions.st_ymin(box) / size)::integer and floor(extensions.st_ymax(box) / size)::integer;
end;
$$;

revoke all on function public.my_cells_near(double precision, double precision, double precision) from public, anon;
grant execute on function public.my_cells_near(double precision, double precision, double precision) to authenticated;

revoke all on function private.polygon_holes(extensions.geometry) from public, anon, authenticated;
revoke all on function private.land_enclosure(
  uuid, extensions.geometry, extensions.geometry, double precision, double precision, double precision
) from public, anon, authenticated;
revoke all on function private.trail_capture(uuid) from public, anon, authenticated;
revoke all on function private.try_lock_trail_regions(uuid) from public, anon, authenticated;
revoke all on function private.process_capture_job(uuid) from public, anon, authenticated;
