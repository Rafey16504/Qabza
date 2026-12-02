-- Territory shapes (step 12): per-tile smoothed polygons rebuilt with every capture, for every owner in the touched
-- tiles, and the bounded viewport RPC other players read them through.
begin;
select plan(22);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  not has_table_privilege('authenticated', 'private.territories', 'select')
    and not has_table_privilege('anon', 'private.territories', 'select')
    and not has_table_privilege('authenticated', 'private.territory_config', 'select'),
  'clients cannot read the territory tables'
);
select ok(
  not has_function_privilege('authenticated', 'private.rebuild_territory_tiles(integer[], integer[])', 'execute')
    and not has_function_privilege('authenticated', 'private.rebuild_all_territories()', 'execute')
    and not has_function_privilege('authenticated', 'private.capture_cells(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.capture_activity(uuid)', 'execute'),
  'clients cannot rebuild territory or run capture'
);
select ok(
  has_function_privilege('authenticated', 'public.territories_in_view(float8, float8, float8, float8, float8)', 'execute')
    and not has_function_privilege('anon', 'public.territories_in_view(float8, float8, float8, float8, float8)', 'execute')
    and not has_function_privilege('anon', 'private.territories_in_view(float8, float8, float8, float8, float8)', 'execute'),
  'signed-in players (only) can read territory in a viewport'
);
select is(
  pg_get_function_result('public.territories_in_view(float8, float8, float8, float8, float8)'::regprocedure),
  'TABLE(is_mine boolean, display_name text, total_area_m2 double precision, geojson json, skin text)',
  'the viewport RPC returns shapes, names, areas and skins only (no ids, trails or timestamps)'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test');
update public.profiles set display_name = 'Alice' where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set display_name = 'Bob' where id = '22222222-2222-4222-8222-222222222222';

-- A point in Islamabad (away from any seeded local city) exactly on a vertical tile boundary (grid x a multiple of the tile size), moved by grid metres.
create function pg_temp.near_seam(p_east_m double precision, p_north_m double precision)
returns extensions.geometry
language sql
as $$
  with seam as (
    select round(extensions.st_x(g) / t.tile_size_m) * t.tile_size_m as x,
           round(extensions.st_y(g) / t.tile_size_m) * t.tile_size_m + t.tile_size_m / 2 as y
      from private.territory_config t,
           extensions.st_transform(extensions.st_point(73.05, 33.70, 4326), private.grid_srid()) g
  )
  select extensions.st_transform(extensions.st_point(seam.x + p_east_m, seam.y + p_north_m, private.grid_srid()), 4326)
    from seam;
$$;

-- Stores an activity along the given grid-metre waypoints (from the seam point), 1.4 m per fix, one fix a second,
-- ending p_end_offset after a fixed base time.
create function pg_temp.walk(p_owner uuid, p_waypoints double precision[][], p_end_offset interval)
returns uuid
language plpgsql
as $$
declare
  pts extensions.geometry[] := array[]::extensions.geometry[];
  a extensions.geometry;
  b extensions.geometry;
  steps integer;
  n integer := 0;
  t_end timestamptz := to_timestamp(1764500000) + p_end_offset;
  trail extensions.geometry;
  new_id uuid;
begin
  for w in 1 .. array_length(p_waypoints, 1) - 1 loop
    a := pg_temp.near_seam(p_waypoints[w][1], p_waypoints[w][2]);
    b := pg_temp.near_seam(p_waypoints[w + 1][1], p_waypoints[w + 1][2]);
    steps := ceil(extensions.st_distance(a::extensions.geography, b::extensions.geography) / 1.4);
    for i in 0 .. steps - 1 loop
      pts := pts || extensions.st_lineinterpolatepoint(extensions.st_makeline(a, b), i::double precision / steps);
    end loop;
  end loop;
  pts := pts || b;
  n := array_length(pts, 1);
  trail := extensions.st_setsrid(extensions.st_multi(extensions.st_makeline(array(
    select extensions.st_makepointm(extensions.st_x(p), extensions.st_y(p),
                                    extract(epoch from t_end) * 1000 - (n - o) * 1000)
      from unnest(pts) with ordinality as u (p, o)
     order by o
  ))), 4326);
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  values (p_owner, gen_random_uuid(), 'walk', t_end - make_interval(secs => n - 1), t_end, trail::extensions.geography,
          array_fill(5::real, array[n]), n, extensions.st_length(trail::extensions.geography))
  returning id into new_id;
  return new_id;
end;
$$;

create function pg_temp.cells_of(p_owner uuid) returns bigint language sql as $$
  select count(*) from public.cells where owner_id = p_owner
$$;
create function pg_temp.territory_cells(p_owner uuid) returns bigint language sql as $$
  select coalesce(sum(cell_count), 0) from private.territories where owner_id = p_owner
$$;

-- Alice walks a 140 m square loop straddling the tile seam.
create temporary table acts (name text primary key, id uuid);
insert into acts select 'alice', pg_temp.walk('11111111-1111-4111-8111-111111111111',
  array[[-70, -70], [70, -70], [70, 70], [-70, 70], [-70, -70]], '0 minutes');
do $$ begin perform private.capture_activity((select id from acts where name = 'alice')); end $$;

select is(
  (select count(*)::integer from private.territories where owner_id = '11111111-1111-4111-8111-111111111111'),
  2,
  'a capture across a tile seam builds one territory row per tile'
);
select is(
  pg_temp.territory_cells('11111111-1111-4111-8111-111111111111'),
  pg_temp.cells_of('11111111-1111-4111-8111-111111111111'),
  'territory rows count exactly the owner''s cells'
);
select ok(
  (select bool_and(extensions.st_covers(
            (select extensions.st_union(t.geom) from private.territories t where t.owner_id = c.owner_id),
            extensions.st_centroid(private.cell_geom(c.cx, c.cy))))
     from public.cells c where c.owner_id = '11111111-1111-4111-8111-111111111111'),
  'the territory covers every owned cell'
);
select is(
  (select extensions.st_numgeometries(extensions.st_union(geom))
     from private.territories where owner_id = '11111111-1111-4111-8111-111111111111'),
  1,
  'tile pieces join into one smooth shape across the seam'
);
select ok(
  (select extensions.st_npoints(extensions.st_union(geom))
     from private.territories where owner_id = '11111111-1111-4111-8111-111111111111')
  < pg_temp.cells_of('11111111-1111-4111-8111-111111111111') / 4,
  'the shape is smoothed, not a staircase of cell edges'
);

-- Bob walks straight through the square later: the cells he covers move to him, and Alice's territory shrinks.
insert into acts select 'bob', pg_temp.walk('22222222-2222-4222-8222-222222222222',
  array[[-150, 0], [150, 0]], '1 hour');
create temporary table before_bob as
  select pg_temp.territory_cells('11111111-1111-4111-8111-111111111111') as alice_cells;
do $$ begin perform private.capture_activity((select id from acts where name = 'bob')); end $$;

select ok(
  pg_temp.territory_cells('11111111-1111-4111-8111-111111111111') < (select alice_cells from before_bob)
    and pg_temp.territory_cells('11111111-1111-4111-8111-111111111111')
        = pg_temp.cells_of('11111111-1111-4111-8111-111111111111'),
  'a rival capture rebuilds the previous owner''s territory too'
);
select is(
  pg_temp.territory_cells('22222222-2222-4222-8222-222222222222'),
  pg_temp.cells_of('22222222-2222-4222-8222-222222222222'),
  'and the capturer''s'
);
select ok(
  not exists (
    select 1 from private.territories a join private.territories b
      on a.owner_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')
         and b.owner_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')
         and b.owner_id <> a.owner_id and extensions.st_overlaps(a.geom, b.geom)
         and extensions.st_area(extensions.st_intersection(a.geom, b.geom)::extensions.geography) > 50
  ),
  'owners'' territories do not overlap beyond the smoothing'
);

-- Idempotent and order-independent: territory is a function of the cells alone.
-- Scoped to this test's players (a local DB may hold a seeded city), so tiles are rebuilt by hand, not all of them.
create temporary table snap as
  select tx, ty, owner_id, cell_count, geom from private.territories
   where owner_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222');
do $$ begin perform private.capture_activity((select id from acts where name = 'bob')); end $$;
do $$ begin perform private.rebuild_territory_tiles(array(select tx from snap), array(select ty from snap)); end $$;
select is(
  (select count(*)::integer
     from (select * from private.territories
            where owner_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')) t
     full join snap s using (tx, ty, owner_id)
    where s.owner_id is null or t.owner_id is null or s.cell_count <> t.cell_count
       or not extensions.st_equals(s.geom, t.geom)),
  0,
  're-running a capture or rebuilding its tiles gives the same territory'
);

-- Viewport RPC -------------------------------------------------------------------------------------------------
create temporary table view_box as
  select extensions.st_xmin(b) as w, extensions.st_ymin(b) as s, extensions.st_xmax(b) as e, extensions.st_ymax(b) as n
    from (select extensions.st_expand(pg_temp.near_seam(0, 0), 0.01) as b) x;
grant select on view_box to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select is(
  (select string_agg(display_name || ':' || is_mine, ',' order by display_name)
     from view_box v, public.territories_in_view(v.w, v.s, v.e, v.n, 16)),
  'Alice:true,Bob:false',
  'the viewport lists each owner once, marking mine'
);
select ok(
  (select bool_and(geojson ->> 'type' = 'MultiPolygon')
     from view_box v, public.territories_in_view(v.w, v.s, v.e, v.n, 16)),
  'shapes come as GeoJSON MultiPolygons'
);
select is(
  (select total_area_m2 from view_box v, public.territories_in_view(v.w, v.s, v.e, v.n, 16) where is_mine),
  (select count(*) * 100.0::float8 from public.cells),  -- owner-only RLS: Alice sees just her own cells here
  'the area is the owner''s total held area'
);
select is(
  (select count(*)::integer from public.territories_in_view(73.0, 30.0, 75.0, 32.0, 8)),
  0,
  'a viewport wider than the limit gets no shapes'
);
select throws_ok(
  $$ select * from public.territories_in_view(75.0, 31.0, 74.0, 32.0, 14) $$,
  '22023', 'invalid viewport', 'an inverted viewport is rejected'
);
select throws_ok(
  $$ select * from public.territories_in_view(74.0, 31.0, 74.1, 31.1, 40) $$,
  '22023', 'invalid viewport', 'an impossible zoom is rejected'
);
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok(
  $$ select * from public.territories_in_view(74.0, 31.0, 74.1, 31.1, 14) $$,
  '42501', 'not signed in', 'a caller without a user gets nothing'
);
reset role;

-- Account deletion and config guard ----------------------------------------------------------------------------
delete from auth.users where id = '22222222-2222-4222-8222-222222222222';
select is(
  pg_temp.territory_cells('22222222-2222-4222-8222-222222222222'),
  0::bigint,
  'a deleted account''s territory goes with it'
);

update private.territory_config set tile_size_m = 1500;
select throws_ok(
  $$ select private.territory_tile_cells() $$,
  '22023', null, 'tiles that don''t nest in the worker''s lock regions are refused'
);

select * from finish();
rollback;
