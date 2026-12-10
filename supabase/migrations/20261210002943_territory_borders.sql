-- Step 43: neighbouring territories meet without crossing.
--
-- Until now each owner's cells were smoothed on their own (closing: buffer(+r) then buffer(-r), r = 6 m), so a closing
-- filled the staircase corners of a shared border with the neighbour's cells, and swallowed any neighbour's patch
-- narrower than 2r inside it (a 10 m strip of player A inside B's land vanished under B's fill). Ownership never
-- overlapped (one owner per cell); the drawing did.
--
-- Now a tile is shaped for all its owners together. Each owner's closed shape keeps only the space no one else claims:
--   shape(A) = (closed(A) - contested - all cells) + cells(A)
-- where contested is the space two or more owners' closings reach. So a closing still rounds an owner's outer edges and
-- fills unclaimed corners, but stops at other owners' cells (a shared border is the exact cell edge, the same vertices on
-- both sides) and at gaps a neighbour's closing reaches too (left to nobody, so the result doesn't depend on any order).
-- Every owner's own cells are always in its shape, and never in anyone else's. Margins, tiles and the viewport RPC are
-- unchanged: a tile still depends only on the cells in it + margin_m, which covers the closing.

drop function private.smooth_cells(integer[], integer[], integer, integer);

-- An owner's cells as one polygon in the grid's planar metres: horizontal runs of adjacent cells, unioned (a few strips
-- instead of every square, ~5x faster).
create function private.cell_shape(p_cxs integer[], p_cys integer[])
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  with runs as (
    select z.cy, min(z.cx) as x0, max(z.cx) as x1
      from (
        select cv.cx, cv.cy, cv.cx - row_number() over (partition by cv.cy order by cv.cx) as run
          from (select distinct u.cx, u.cy from unnest(p_cxs, p_cys) as u (cx, cy)) cv
      ) z
     group by z.cy, z.run
  )
  select extensions.st_union(extensions.st_makeenvelope(
           r.x0 * private.grid_cell_size_m(), r.cy * private.grid_cell_size_m(),
           (r.x1 + 1) * private.grid_cell_size_m(), (r.cy + 1) * private.grid_cell_size_m(),
           private.grid_srid()))
    from runs r;
$$;

-- A cell shape closed with buffer(+r) / buffer(-r) (fills staircase corners and diagonal gaps), lightly simplified.
create function private.closed_shape(p_cells extensions.geometry)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select extensions.st_simplifypreservetopology(
           extensions.st_buffer(extensions.st_buffer(p_cells, c.smooth_radius_m, 'quad_segs=' || c.buffer_quad_segs),
                                -c.smooth_radius_m, 'quad_segs=' || c.buffer_quad_segs),
           c.store_simplify_m)
    from private.territory_config c;
$$;

-- Rebuilds the given tiles from public.cells, for every owner with cells in them. Idempotent and order-independent.
-- Owners with cells only in a tile's margin shape their neighbours but get no row for that tile.
create or replace function private.rebuild_territory_tiles(p_txs integer[], p_tys integer[])
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  k integer := private.territory_tile_cells();
  m integer := private.territory_margin_cells();
  tile_m double precision;
  written integer;
begin
  select c.tile_size_m into strict tile_m from private.territory_config c;

  delete from private.territories t
   using unnest(p_txs, p_tys) as tile (tx, ty)
   where t.tx = tile.tx and t.ty = tile.ty;

  insert into private.territories (tx, ty, owner_id, cell_count, geom)
  with owners as materialized (
    select tile.tx, tile.ty, c.owner_id,
           count(*) filter (where c.cx between tile.tx * k and tile.tx * k + k - 1
                              and c.cy between tile.ty * k and tile.ty * k + k - 1)::integer as cell_count,
           private.cell_shape(array_agg(c.cx), array_agg(c.cy)) as cells
      from (select distinct u.tx, u.ty from unnest(p_txs, p_tys) as u (tx, ty)) tile
      -- One (cx, cy) index range per grid column: a range on cx alone would scan the city's whole strip.
      cross join lateral generate_series(tile.tx * k - m, tile.tx * k + k - 1 + m) as col (cx)
      join public.cells c
        on c.cx = col.cx
       and c.cy between tile.ty * k - m and tile.ty * k + k - 1 + m
     group by tile.tx, tile.ty, c.owner_id
  ), closed as materialized (
    select o.tx, o.ty, o.owner_id, o.cell_count, o.cells, private.closed_shape(o.cells) as closed
      from owners o
  ), contested as (
    -- Space reached by two or more owners' closings in a tile.
    select a.tx, a.ty, extensions.st_union(extensions.st_intersection(a.closed, b.closed)) as g
      from closed a
      join closed b
        on b.tx = a.tx and b.ty = a.ty and b.owner_id > a.owner_id
       and a.closed operator(extensions.&&) b.closed
     group by a.tx, a.ty
  ), blocked as (
    -- Per tile, what no closing may add to its owner: contested space and every owner's cells (each owner's own cells
    -- are added back below).
    select a.tx, a.ty,
           coalesce(extensions.st_union(extensions.st_union(a.cells), k2.g), extensions.st_union(a.cells)) as g
      from closed a
      left join contested k2 on k2.tx = a.tx and k2.ty = a.ty
     group by a.tx, a.ty, k2.g
  ), shaped as (
    select a.tx, a.ty, a.owner_id, a.cell_count,
           -- A 1 cm simplify only drops the collinear points the cell union leaves; corners stay where they are, the
           -- same on both sides of a shared border.
           extensions.st_simplifypreservetopology(
             extensions.st_union(extensions.st_difference(a.closed, b.g), a.cells), 0.01
           ) as g
      from closed a
      join blocked b on b.tx = a.tx and b.ty = a.ty
     where a.cell_count > 0
  )
  select s.tx, s.ty, s.owner_id, s.cell_count, s.geom
    from (
      select sh.tx, sh.ty, sh.owner_id, sh.cell_count,
             extensions.st_multi(extensions.st_transform(
               extensions.st_collectionextract(extensions.st_makevalid(extensions.st_intersection(
                 sh.g,
                 extensions.st_makeenvelope(sh.tx * tile_m, sh.ty * tile_m, (sh.tx + 1) * tile_m, (sh.ty + 1) * tile_m,
                                            private.grid_srid())
               )), 3),
               4326)) as geom
        from shaped sh
    ) s
   where not extensions.st_isempty(s.geom);
  get diagnostics written = row_count;
  return written;
end;
$$;

comment on table private.territories is
  'Territory per tile and owner, derived from public.cells by private.rebuild_territory_tiles: smoothed, but never over '
  'another owner''s cells or space a neighbour''s smoothing also reaches.';

revoke all on function private.cell_shape(integer[], integer[]) from public, anon, authenticated;
revoke all on function private.closed_shape(extensions.geometry) from public, anon, authenticated;
revoke all on function private.rebuild_territory_tiles(integer[], integer[]) from public, anon, authenticated;

select private.rebuild_all_territories();
