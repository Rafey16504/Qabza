-- Step 12: territory shapes for the map (game-design.md §3: smooth territory, the grid is never shown).
--
-- Cells stay the source of truth. private.territories caches, per 1 km tile and owner, the owner's cells unioned and
-- smoothed (closing: buffer(+r) then buffer(-r)), lightly simplified and clipped to the tile. Smoothing reads the
-- owner's cells within margin_m around the tile too, so a shape is the same on both sides of a seam, and the clip
-- puts seam edges exactly on the tile lines (meridians / parallels), where neighbouring pieces meet and union cleanly.
-- A tile row depends only on the cells in its tile + margin, so rebuilding it is idempotent and order-independent, and
-- a rebuild covers every owner there: a player who lost cells loses area in the rebuild that gives it to the capturer.
--
-- capture_activity rebuilds every tile within margin_m of a cell whose ownership it changed, in the same transaction.
-- That is safe under concurrency because the worker now also locks the regions within margin_m of the activity (and
-- tiles nest inside lock regions, checked below): two captures whose rebuilds could read or write the same tile need
-- the same region lock, so one always sees the other's committed cells.
--
-- Clients read shapes only through public.territories_in_view: unioned per owner over the viewport, clipped,
-- simplified for the zoom, capped in owners and viewport size. It returns owner names and total area, never cells,
-- activity ids, trails or timestamps.

create table private.territory_config (
  id boolean primary key default true check (id),
  -- Side of a territory tile (grid metres). Must be a multiple of the cell size and divide the worker's region_size_m.
  tile_size_m double precision not null check (tile_size_m > 0),
  -- Closing radius: fills the staircase corners and diagonal gaps between cells.
  smooth_radius_m double precision not null check (smooth_radius_m >= 0),
  -- Segments per quarter circle in the smoothing buffers (fewer = fewer vertices to store and send).
  buffer_quad_segs integer not null check (buffer_quad_segs between 1 and 8),
  -- Stored shapes are simplified this much (drops collinear cell edges and arc points); keep it below min_simplify_m.
  store_simplify_m double precision not null check (store_simplify_m >= 0),
  -- Cells this close outside a tile shape it too: must cover the closing (2r) and the stored simplification.
  margin_m double precision not null,
  -- Simplification tolerance: simplify_px screen pixels at the requested zoom, never below min_simplify_m.
  min_simplify_m double precision not null check (min_simplify_m >= 0),
  simplify_px double precision not null check (simplify_px >= 0),
  -- A viewport wider or taller than this (grid metres) gets no shapes: the app asks players to zoom in.
  max_view_span_m double precision not null check (max_view_span_m > 0),
  -- At most this many owners per viewport, those holding the most cells in view first.
  max_view_owners integer not null check (max_view_owners >= 1),
  check (margin_m >= 2 * smooth_radius_m + store_simplify_m)
);

comment on table private.territory_config is 'Territory shape tuning (tiles, smoothing, viewport limits).';

insert into private.territory_config
  (tile_size_m, smooth_radius_m, buffer_quad_segs, store_simplify_m, margin_m, min_simplify_m, simplify_px,
   max_view_span_m, max_view_owners)
values
  (1000, 6, 2, 1, 20, 2, 1, 25000, 300);

alter table private.territory_config enable row level security;
revoke all on table private.territory_config from public, anon, authenticated;

-- One row per (tile, owner holding cells in it). Rebuilt from public.cells; never written anywhere else.
create table private.territories (
  tx integer not null,
  ty integer not null,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  -- The owner's cells inside this tile (not the margin).
  cell_count integer not null check (cell_count > 0),
  geom extensions.geometry(MultiPolygon, 4326) not null,
  primary key (tx, ty, owner_id)
);

comment on table private.territories is
  'Smoothed territory per tile and owner, derived from public.cells by private.rebuild_territory_tiles.';

create index territories_geom_idx on private.territories using gist (geom);
create index territories_owner_id_idx on private.territories (owner_id);

alter table private.territories enable row level security;
revoke all on table private.territories from public, anon, authenticated;

-- Cells per tile side, after checking the tiles line up with the cell grid and the worker's lock regions.
create function private.territory_tile_cells()
returns integer
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  tile double precision;
  region double precision;
  cell double precision := private.grid_cell_size_m();
begin
  select c.tile_size_m into strict tile from private.territory_config c;
  select w.region_size_m into strict region from private.capture_worker_config w;
  if mod(tile::numeric, cell::numeric) <> 0 or mod(region::numeric, tile::numeric) <> 0 then
    raise exception 'territory tile % m must be a multiple of the % m cell and divide the % m lock region',
      tile, cell, region using errcode = '22023';
  end if;
  return (tile / cell)::integer;
end;
$$;

-- Margin around a tile, in whole cells.
create function private.territory_margin_cells()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select ceil(c.margin_m / private.grid_cell_size_m())::integer from private.territory_config c;
$$;

-- An owner's cells around one tile, as a smooth MultiPolygon (4326) clipped to the tile, or empty: the union of the
-- cell squares in the grid's planar metres, closed with buffer(+r) / buffer(-r), lightly simplified, then clipped.
-- The viewport query simplifies further for its zoom, after joining tiles.
create function private.smooth_cells(p_cxs integer[], p_cys integer[], p_tx integer, p_ty integer)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  with cfg as (
    select c.smooth_radius_m as r, 'quad_segs=' || c.buffer_quad_segs as style, c.store_simplify_m as tol,
           extensions.st_makeenvelope(p_tx * c.tile_size_m, p_ty * c.tile_size_m,
                                      (p_tx + 1) * c.tile_size_m, (p_ty + 1) * c.tile_size_m,
                                      private.grid_srid()) as tile
      from private.territory_config c
  ), runs as (
    -- Horizontal runs of adjacent cells, so the union gets a few strips instead of every square (~5x faster).
    select z.cy, min(z.cx) as x0, max(z.cx) as x1
      from (
        select cv.cx, cv.cy, cv.cx - row_number() over (partition by cv.cy order by cv.cx) as run
          from (select distinct u.cx, u.cy from unnest(p_cxs, p_cys) as u (cx, cy)) cv
      ) z
     group by z.cy, z.run
  ), cells as (
    select extensions.st_union(extensions.st_makeenvelope(
             r.x0 * private.grid_cell_size_m(), r.cy * private.grid_cell_size_m(),
             (r.x1 + 1) * private.grid_cell_size_m(), (r.cy + 1) * private.grid_cell_size_m(),
             private.grid_srid())) as g
      from runs r
  )
  select extensions.st_multi(extensions.st_transform(
           extensions.st_collectionextract(extensions.st_makevalid(extensions.st_intersection(
             extensions.st_simplifypreservetopology(
               extensions.st_buffer(extensions.st_buffer(cells.g, cfg.r, cfg.style), -cfg.r, cfg.style), cfg.tol
             ),
             cfg.tile
           )), 3),
           4326))
    from cells, cfg;
$$;

-- Rebuilds the given tiles from public.cells, for every owner with cells in them. Idempotent.
create function private.rebuild_territory_tiles(p_txs integer[], p_tys integer[])
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  k integer := private.territory_tile_cells();
  m integer := private.territory_margin_cells();
  written integer;
begin
  delete from private.territories t
   using unnest(p_txs, p_tys) as tile (tx, ty)
   where t.tx = tile.tx and t.ty = tile.ty;

  insert into private.territories (tx, ty, owner_id, cell_count, geom)
  select s.tx, s.ty, s.owner_id, s.cell_count, s.geom
    from (
      select tile.tx, tile.ty, c.owner_id,
             count(*) filter (where c.cx between tile.tx * k and tile.tx * k + k - 1
                                and c.cy between tile.ty * k and tile.ty * k + k - 1)::integer as cell_count,
             private.smooth_cells(array_agg(c.cx), array_agg(c.cy), tile.tx, tile.ty) as geom
        from (select distinct u.tx, u.ty from unnest(p_txs, p_tys) as u (tx, ty)) tile
        -- One (cx, cy) index range per grid column: a range on cx alone would scan the city's whole strip.
        cross join lateral generate_series(tile.tx * k - m, tile.tx * k + k - 1 + m) as col (cx)
        join public.cells c
          on c.cx = col.cx
         and c.cy between tile.ty * k - m and tile.ty * k + k - 1 + m
       group by tile.tx, tile.ty, c.owner_id
    ) s
   where s.cell_count > 0
     and not extensions.st_isempty(s.geom);
  get diagnostics written = row_count;
  return written;
end;
$$;

-- Tiles whose shapes depend on the given cells: the cells' own tiles and any tile within the margin of them.
create function private.territory_tiles_near(p_cxs integer[], p_cys integer[])
returns table (tx integer, ty integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct floor((cv.cx + dx * m.cells)::numeric / k.cells)::integer,
                  floor((cv.cy + dy * m.cells)::numeric / k.cells)::integer
    from unnest(p_cxs, p_cys) as cv (cx, cy),
         (select private.territory_tile_cells() as cells) k,
         (select private.territory_margin_cells() as cells) m,
         (values (-1), (0), (1)) as x (dx),
         (values (-1), (0), (1)) as y (dy);
$$;

-- Rebuilds every tile that has cells or territory (after a bulk load, a tuning change or account deletions).
create function private.rebuild_all_territories()
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  k integer := private.territory_tile_cells();
  txs integer[];
  tys integer[];
begin
  select coalesce(array_agg(t.tx), '{}'), coalesce(array_agg(t.ty), '{}') into txs, tys
    from (
      select floor(c.cx::numeric / k)::integer as tx, floor(c.cy::numeric / k)::integer as ty from public.cells c
      union
      select t.tx, t.ty from private.territories t
    ) t;
  return private.rebuild_territory_tiles(txs, tys);
end;
$$;

-- capture_activity becomes "apply the rules, then rebuild the touched territory". The step 11 body is kept as is
-- under a new name, so the contest rules stay in one place.
alter function private.capture_activity(uuid) rename to capture_cells;

comment on function private.capture_cells(uuid) is
  'Corridor + loop capture of one activity''s cells under the contest rules. Called only by capture_activity.';

create function private.capture_activity(p_activity_id uuid)
returns table (captured integer, kept integer, taken integer, too_late integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cxs integer[];
  cys integer[];
begin
  return query select * from private.capture_cells(p_activity_id);

  -- Tiles near the cells this activity changed (or, on an earlier run, changed) hands. Previous owners of taken
  -- cells hold land in the same tiles, so they are rebuilt too.
  select coalesce(array_agg(t.tx), '{}'), coalesce(array_agg(t.ty), '{}') into cxs, cys
    from private.territory_tiles_near(
           array(select ac.cx from private.activity_captures ac
                  where ac.activity_id = p_activity_id and ac.outcome in ('captured', 'taken') order by ac.cx, ac.cy),
           array(select ac.cy from private.activity_captures ac
                  where ac.activity_id = p_activity_id and ac.outcome in ('captured', 'taken') order by ac.cx, ac.cy)
         ) t;
  perform private.rebuild_territory_tiles(cxs, cys);
end;
$$;

comment on function private.capture_activity(uuid) is
  'Corridor + loop capture for one activity under the contest rules, then its territory tiles. Idempotent.';

-- Unchanged from step 10 except the box also grows by the territory margin, so the tiles a capture rebuilds (within
-- margin_m of its cells) lie in regions it holds. Try-locks (until commit) every region the activity's cells or
-- rebuilt tiles can fall in; false when any is held by another transaction. Every job also takes the global key
-- shared, so an activity spanning more than max_region_locks regions can lock everything with it exclusively.
create or replace function private.try_lock_capture_regions(p_activity_id uuid)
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
           (select max(c.corridor_half_width_m) from private.capture_config c) + private.grid_cell_size_m()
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


-- Territory shapes in a viewport, one row per owner (most cells in view first).
--
-- Security definer, stated reason: other players' territory and display names are not readable by clients
-- (private.territories has no grants; profiles are owner-only). This function is the one bounded way to see them:
-- it returns shapes, names and total area only, takes no user id (auth.uid() decides only is_mine), caps the
-- viewport size and owner count, and is reached through the security invoker public.territories_in_view.
create function private.territories_in_view(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_zoom double precision
)
returns table (is_mine boolean, display_name text, total_area_m2 double precision, geojson json)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  cfg private.territory_config;
  view_box extensions.geometry;
  grid_box extensions.geometry;
  clip extensions.geometry;
  tol_deg double precision;
  -- GeoJSON coordinate decimals: 1e-6 deg is ~0.1 m, plenty when zoomed in; fewer digits when zoomed out.
  decimals integer := case when p_zoom >= 15 then 6 when p_zoom >= 12 then 5 else 4 end;
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_west is null or p_south is null or p_east is null or p_north is null or p_zoom is null
     or not (p_west >= -180 and p_east <= 180 and p_west < p_east)
     or not (p_south >= -85 and p_north <= 85 and p_south < p_north)
     or not (p_zoom between 0 and 24) then
    raise exception 'invalid viewport' using errcode = '22023';
  end if;
  select * into strict cfg from private.territory_config;

  view_box := extensions.st_makeenvelope(p_west, p_south, p_east, p_north, 4326);
  grid_box := extensions.st_transform(view_box, private.grid_srid());
  if greatest(extensions.st_xmax(grid_box) - extensions.st_xmin(grid_box),
              extensions.st_ymax(grid_box) - extensions.st_ymin(grid_box)) > cfg.max_view_span_m then
    return;
  end if;

  -- A margin around the view, so panning a little doesn't show cut edges before the refetch.
  clip := extensions.st_expand(view_box, (p_east - p_west) * 0.25, (p_north - p_south) * 0.25);
  -- Metres per pixel of a 512 px Mapbox tile at this zoom and latitude, as degrees.
  tol_deg := greatest(
    cfg.min_simplify_m,
    cfg.simplify_px * 78271.517 * cos(radians((p_south + p_north) / 2)) / 2 ^ p_zoom
  ) / 111320;

  return query
    with in_view as (
      select t.owner_id, sum(t.cell_count) as cells_in_view
        from private.territories t
       where t.geom operator(extensions.&&) clip
       group by t.owner_id
       order by cells_in_view desc, t.owner_id
       limit cfg.max_view_owners
    ), shapes as (
      -- Union first: tile pieces meet exactly on the seams only before simplification moves their vertices.
      select v.owner_id, v.cells_in_view,
             extensions.st_simplifypreservetopology(
               extensions.st_intersection(extensions.st_union(t.geom), clip), tol_deg
             ) as g
        from in_view v
        join private.territories t on t.owner_id = v.owner_id and t.geom operator(extensions.&&) clip
       group by v.owner_id, v.cells_in_view
    )
    select s.owner_id = caller,
           p.display_name,
           (select sum(a.cell_count) from private.territories a where a.owner_id = s.owner_id) * cell_m2,
           extensions.st_asgeojson(extensions.st_multi(extensions.st_collectionextract(s.g, 3)), decimals)::json
      from shapes s
      join public.profiles p on p.id = s.owner_id
     where not extensions.st_isempty(extensions.st_collectionextract(s.g, 3))
     order by s.cells_in_view desc, s.owner_id;
end;
$$;

comment on function private.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) is
  'Territory shapes, owner names and total areas in a viewport. Only reachable through public.territories_in_view.';

-- Thin Data API entry point: supabase.rpc('territories_in_view', { west, south, east, north, zoom }).
create function public.territories_in_view(
  west double precision, south double precision, east double precision, north double precision,
  zoom double precision
)
returns table (is_mine boolean, display_name text, total_area_m2 double precision, geojson json)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.territories_in_view(west, south, east, north, zoom);
$$;

comment on function public.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) is
  'Territory in a viewport (lng/lat bounds, Mapbox zoom): one smoothed MultiPolygon per owner, with name and area.';

-- Territory for everything captured before this migration.
select private.rebuild_all_territories();

revoke all on function private.territory_tile_cells() from public, anon, authenticated;
revoke all on function private.territory_margin_cells() from public, anon, authenticated;
revoke all on function private.smooth_cells(integer[], integer[], integer, integer) from public, anon, authenticated;
revoke all on function private.territory_tiles_near(integer[], integer[]) from public, anon, authenticated;
revoke all on function private.rebuild_territory_tiles(integer[], integer[]) from public, anon, authenticated;
revoke all on function private.rebuild_all_territories() from public, anon, authenticated;
revoke all on function private.capture_cells(uuid) from public, anon, authenticated;
revoke all on function private.capture_activity(uuid) from public, anon, authenticated;
revoke all on function private.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) from public, anon, authenticated;
grant execute on function private.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) to authenticated;
revoke all on function public.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) from public, anon, authenticated;
grant execute on function public.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) to authenticated;
