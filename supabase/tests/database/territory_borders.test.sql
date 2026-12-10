-- Step 43: neighbouring territories meet without crossing. Each owner's smoothing (closing) stops at other owners'
-- cells and at gaps a neighbour's smoothing also reaches; a lone owner's shape is still smoothed.
begin;
select plan(9);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'cara@example.test');

-- Cell (0, 0) of the scenario: 30 cells into the tile holding a point in Islamabad (away from seams and seeded cities).
create function pg_temp.origin()
returns table (cx integer, cy integer, tx integer, ty integer)
language sql
as $$
  select (t.tx * k + 30), (t.ty * k + 30), t.tx, t.ty
    from (select private.territory_tile_cells() as k) kk(k),
         lateral (
           select floor(extensions.st_x(g) / c.tile_size_m)::integer as tx,
                  floor(extensions.st_y(g) / c.tile_size_m)::integer as ty
             from private.territory_config c,
                  extensions.st_transform(extensions.st_point(73.05, 33.70, 4326), private.grid_srid()) g
         ) t;
$$;

create function pg_temp.put(p_owner uuid, p_i integer, p_j integer)
returns void
language sql
as $$
  insert into public.cells (cx, cy, owner_id, captured_at)
  select o.cx + p_i, o.cy + p_j, p_owner, now() from pg_temp.origin() o;
$$;

-- A cell's square (4326), for "is this cell drawn as X's".
create function pg_temp.cell(p_i integer, p_j integer)
returns extensions.geometry
language sql
as $$
  select extensions.st_transform(extensions.st_makeenvelope(
           (o.cx + p_i) * 10.0, (o.cy + p_j) * 10.0, (o.cx + p_i + 1) * 10.0, (o.cy + p_j + 1) * 10.0,
           private.grid_srid()), 4326)
    from pg_temp.origin() o;
$$;

create function pg_temp.shape(p_owner uuid)
returns extensions.geometry
language sql
as $$
  select t.geom from private.territories t, pg_temp.origin() o
   where t.tx = o.tx and t.ty = o.ty and t.owner_id = p_owner;
$$;

create function pg_temp.area_m2(p_geom extensions.geometry)
returns double precision
language sql
as $$
  select coalesce(extensions.st_area(extensions.st_transform(p_geom, private.grid_srid())), 0);
$$;

create function pg_temp.clear()
returns void
language sql
as $$
  delete from public.cells where owner_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333');
$$;

create function pg_temp.rebuild()
returns void
language sql
as $$
  select private.rebuild_territory_tiles(array[o.tx], array[o.ty]) from pg_temp.origin() o;
$$;

-- Scenario 1: Alice below a staircase border (3-cell steps every 4 columns), Bob above it, and a 1-cell-wide strip of
-- Alice's inside Bob's land (overlap-borders.png / overlap-patches.png).
select pg_temp.put('11111111-1111-4111-8111-111111111111', i, j)
  from generate_series(0, 39) i, generate_series(0, 39) j
 where j < 20 + (i / 4) % 2 * 3;
select pg_temp.put('11111111-1111-4111-8111-111111111111', 10, j) from generate_series(30, 38) j;
select pg_temp.put('22222222-2222-4222-8222-222222222222', i, j)
  from generate_series(0, 39) i, generate_series(0, 49) j
 where j >= 20 + (i / 4) % 2 * 3 and not (i = 10 and j between 30 and 38);
select pg_temp.rebuild();

select is(
  round(pg_temp.area_m2(extensions.st_intersection(pg_temp.shape('11111111-1111-4111-8111-111111111111'),
                                                   pg_temp.shape('22222222-2222-4222-8222-222222222222')))::numeric, 2),
  0.00,
  'neighbouring territories never overlap along a staircase border'
);
select ok(
  extensions.st_covers(pg_temp.shape('11111111-1111-4111-8111-111111111111'),
                       extensions.st_union(pg_temp.cell(10, 30), pg_temp.cell(10, 38))),
  'a 1-cell strip inside another player''s land is still drawn as its owner''s'
);
select is(
  round(pg_temp.area_m2(extensions.st_intersection(pg_temp.shape('22222222-2222-4222-8222-222222222222'),
                                                   pg_temp.cell(10, 34)))::numeric, 2),
  0.00,
  'the surrounding player''s smoothing does not cover that strip'
);
select ok(
  abs(pg_temp.area_m2(pg_temp.shape('11111111-1111-4111-8111-111111111111'))
      - (select count(*) * 100 from public.cells where owner_id = '11111111-1111-4111-8111-111111111111')) < 1
    and abs(pg_temp.area_m2(pg_temp.shape('22222222-2222-4222-8222-222222222222'))
      - (select count(*) * 100 from public.cells where owner_id = '22222222-2222-4222-8222-222222222222')) < 1,
  'with no free space between them, each shape is exactly its owner''s cells'
);

-- Scenario 2: one unclaimed cell (10, 5) where Alice's row crosses Cara's column: Alice's closing bridges it
-- left-right, Cara's top-bottom; where both reach, nobody gets it.
select pg_temp.clear();
select pg_temp.put('11111111-1111-4111-8111-111111111111', i, 5) from generate_series(0, 20) i where i <> 10;
select pg_temp.put('33333333-3333-4333-8333-333333333333', 10, j) from generate_series(0, 10) j where j <> 5;
select pg_temp.rebuild();

select is(
  round(pg_temp.area_m2(extensions.st_intersection(pg_temp.shape('11111111-1111-4111-8111-111111111111'),
                                                   pg_temp.shape('33333333-3333-4333-8333-333333333333')))::numeric, 2),
  0.00,
  'space two players'' smoothing both reach is drawn as nobody''s (the shapes never overlap)'
);
select ok(
  extensions.st_covers(pg_temp.shape('11111111-1111-4111-8111-111111111111'), pg_temp.cell(9, 5))
    and extensions.st_covers(pg_temp.shape('11111111-1111-4111-8111-111111111111'), pg_temp.cell(11, 5))
    and extensions.st_covers(pg_temp.shape('33333333-3333-4333-8333-333333333333'), pg_temp.cell(10, 4))
    and extensions.st_covers(pg_temp.shape('33333333-3333-4333-8333-333333333333'), pg_temp.cell(10, 6)),
  'each owner''s own cells stay in its shape'
);

-- Scenario 3: a lone owner is still smoothed: an L's inner corner and a diagonal step get filled.
select pg_temp.clear();
select pg_temp.put('11111111-1111-4111-8111-111111111111', i, j)
  from generate_series(0, 9) i, generate_series(0, 9) j
 where i < 3 or j < 3;
select pg_temp.put('22222222-2222-4222-8222-222222222222', 30, 30);
select pg_temp.put('22222222-2222-4222-8222-222222222222', 31, 31);
select pg_temp.rebuild();

select ok(
  pg_temp.area_m2(pg_temp.shape('11111111-1111-4111-8111-111111111111')) > 5100 + 5,
  'a lone owner''s inner corner is still rounded (shape larger than its cells)'
);
select ok(
  extensions.st_numgeometries(pg_temp.shape('22222222-2222-4222-8222-222222222222')) = 1,
  'diagonal cells still join into one piece'
);

-- Rebuilding again gives the same shapes.
create temp table before_rebuild as select owner_id, geom from private.territories;
select pg_temp.rebuild();
select ok(
  not exists (
    select 1 from private.territories t
      full join before_rebuild b on b.owner_id = t.owner_id
     where b.geom is null or t.geom is null or not extensions.st_equals(b.geom, t.geom)
  ),
  'rebuilding the same cells gives the same shapes'
);

select * from finish();
rollback;
