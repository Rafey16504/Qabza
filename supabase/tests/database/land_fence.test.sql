-- Step 44: an activity closes a loop against land its player already holds (private.land_enclosure, called by
-- private.trail_capture): the player's cells within fence_reach_m of the trail + the trail's capture area + links of at
-- most pause_join_distance_m from trail ends to that land form a fence, and its new holes are claimed by the activity.
-- Every scenario is a ~199 m square, 3 km from the next, for its own players: a "U" walked first (east, north, west
-- sides), then a closing walk down the west side.
begin;
select plan(25);

select is(
  (select array_agg(fence_reach_m order by activity_type) from private.capture_config),
  array[1000, 1000, 1000, 1000]::double precision[],
  'every activity type fences with land within 1 km of the trail'
);

select ok(
  not has_function_privilege('authenticated',
    'private.land_enclosure(uuid, extensions.geometry, extensions.geometry, double precision, double precision, double precision)',
    'execute'),
  'clients cannot call land_enclosure'
);

insert into auth.users (id, email)
select ('00000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'p' || n || '@example.test'
  from generate_series(1, 14) n;
create function pg_temp.player(p_n integer)
returns uuid
language sql
as $$ select ('00000000-0000-4000-8000-0000000000' || lpad(p_n::text, 2, '0'))::uuid $$;

-- Fixture builder (as in pause_joins.test.sql, with a start time and an owner) -----------------------------------
create temporary table pts (act text, i integer, lng double precision, lat double precision, ts_ms bigint);

-- The south-west corner of scenario k's square.
create function pg_temp.corner(p_k integer)
returns extensions.geography
language sql
as $$ select extensions.st_point(74.3 + 0.03 * p_k, 31.6, 4326)::extensions.geography $$;

-- One fix at p_at, p_east_m east and p_north_m north of it, p_min minutes after a fixed time.
create function pg_temp.start(p_act text, p_at extensions.geography, p_east_m double precision,
                              p_north_m double precision, p_min integer)
returns void
language sql
as $$
  insert into pts
  select p_act, 0, extensions.st_x(q::extensions.geometry), extensions.st_y(q::extensions.geometry),
         1764500000000 + p_min * 60000::bigint
    from extensions.st_project(extensions.st_project(p_at, p_east_m, radians(90)), p_north_m, radians(0)) q;
$$;

-- n more fixes heading `az_deg`, one a second, 1.4 m apart.
create function pg_temp.leg(p_act text, p_az_deg double precision, p_n integer)
returns void
language sql
as $$
  insert into pts
  select p_act, l.i + g, extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         l.ts_ms + g * 1000::bigint
    from (select * from pts where act = p_act order by i desc limit 1) l,
         generate_series(1, p_n) g,
         extensions.st_project(extensions.st_point(l.lng, l.lat, 4326)::extensions.geography, g * 1.4,
                               radians(p_az_deg)) p;
$$;

create temporary table acts (name text primary key, id uuid);
create function pg_temp.id(p_name text) returns uuid language sql as $$ select id from acts where name = p_name $$;

create function pg_temp.store(p_act text, p_owner integer)
returns void
language sql
as $$
  with trail as (
    select extensions.st_setsrid(extensions.st_multi(
             extensions.st_makeline(extensions.st_makepointm(lng, lat, ts_ms) order by i)), 4326) g
      from pts where act = p_act
  ), stored as (
    insert into public.activities
      (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
    select pg_temp.player(p_owner), gen_random_uuid(), 'walk',
           to_timestamp((select min(ts_ms) from pts where act = p_act) / 1000.0),
           to_timestamp((select max(ts_ms) from pts where act = p_act) / 1000.0),
           trail.g::extensions.geography,
           (select array_agg(5::real order by i) from pts where act = p_act),
           (select count(*) from pts where act = p_act),
           extensions.st_length(trail.g::extensions.geography)
      from trail
    returning id
  )
  insert into acts select p_act, stored.id from stored;
$$;

-- The U (east, north and west sides) walked by p_owner at minute p_min.
create function pg_temp.u(p_act text, p_k integer, p_owner integer, p_min integer)
returns void
language plpgsql
as $$
begin
  perform pg_temp.start(p_act, pg_temp.corner(p_k), 0, 0, p_min);
  perform pg_temp.leg(p_act, 90, 142);
  perform pg_temp.leg(p_act, 0, 142);
  perform pg_temp.leg(p_act, 270, 142);
  perform pg_temp.store(p_act, p_owner);
end;
$$;

-- Down the west side from the north-west corner, p_steps of 142 (198.8 m), at minute p_min.
create function pg_temp.close(p_act text, p_k integer, p_owner integer, p_min integer, p_steps integer default 142)
returns void
language plpgsql
as $$
begin
  perform pg_temp.start(p_act, pg_temp.corner(p_k), 0, 198.8, p_min);
  perform pg_temp.leg(p_act, 180, p_steps);
  perform pg_temp.store(p_act, p_owner);
end;
$$;

-- A 100 m east-west walk through the middle of square k.
create function pg_temp.middle(p_act text, p_k integer, p_owner integer, p_min integer, p_east_m double precision)
returns void
language plpgsql
as $$
begin
  perform pg_temp.start(p_act, pg_temp.corner(p_k), p_east_m, 99, p_min);
  perform pg_temp.leg(p_act, 90, 72);
  perform pg_temp.store(p_act, p_owner);
end;
$$;

create temporary table results (name text primary key, captured integer, kept integer, taken integer, too_late integer);
create function pg_temp.capture(p_name text)
returns void
language sql
as $$ insert into results select p_name, r.* from private.capture_activity(pg_temp.id(p_name)) r $$;

-- The owner and claim of the cell at a point of square k.
create function pg_temp.cell_at(p_k integer, p_east_m double precision, p_north_m double precision)
returns public.cells
language sql
as $$
  select c.*
    from extensions.st_transform(
           extensions.st_project(extensions.st_project(pg_temp.corner(p_k), p_east_m, radians(90)), p_north_m,
                                 radians(0))::extensions.geometry,
           private.grid_srid()) g
    join public.cells c
      on c.cx = floor(extensions.st_x(g) / private.grid_cell_size_m())
     and c.cy = floor(extensions.st_y(g) / private.grid_cell_size_m());
$$;

-- Cells of square k's inside (20 m in from every side) held by p_owner.
create function pg_temp.inside_cells(p_k integer, p_owner integer)
returns bigint
language sql
as $$
  select count(*)
    from public.cells c,
         lateral (select extensions.st_transform(extensions.st_makeenvelope(
                    extensions.st_x(extensions.st_project(pg_temp.corner(p_k), 20, radians(90))::extensions.geometry),
                    extensions.st_y(extensions.st_project(pg_temp.corner(p_k), 20, radians(0))::extensions.geometry),
                    extensions.st_x(extensions.st_project(pg_temp.corner(p_k), 179, radians(90))::extensions.geometry),
                    extensions.st_y(extensions.st_project(pg_temp.corner(p_k), 179, radians(0))::extensions.geometry),
                    4326), private.grid_srid()) as b) box
   where c.owner_id = pg_temp.player(p_owner)
     and extensions.st_intersects(box.b, extensions.st_setsrid(extensions.st_makepoint(
           (c.cx + 0.5) * private.grid_cell_size_m(), (c.cy + 0.5) * private.grid_cell_size_m()), private.grid_srid()));
$$;

-- All grid cells of square k's inside, held or not.
create function pg_temp.inside_total(p_k integer)
returns bigint
language sql
as $$
  select count(*)
    from private.area_cells(extensions.st_makeenvelope(
           extensions.st_x(extensions.st_project(pg_temp.corner(p_k), 20, radians(90))::extensions.geometry),
           extensions.st_y(extensions.st_project(pg_temp.corner(p_k), 20, radians(0))::extensions.geometry),
           extensions.st_x(extensions.st_project(pg_temp.corner(p_k), 179, radians(90))::extensions.geometry),
           extensions.st_y(extensions.st_project(pg_temp.corner(p_k), 179, radians(0))::extensions.geometry),
           4326));
$$;

create function pg_temp.loop_m2(p_name text)
returns double precision
language sql
as $$ select a.loop_area_m2 from public.activities a where a.id = pg_temp.id(p_name) $$;

-- 1. The U alone encloses nothing; the closing walk alone neither; together they do ----------------------------
select pg_temp.u('u1', 1, 1, 0);
select pg_temp.close('c1', 1, 1, 60);
select pg_temp.capture('u1');
select is(pg_temp.loop_m2('u1'), 0::double precision, 'an open U has no loop');
select pg_temp.capture('c1');
select cmp_ok(pg_temp.loop_m2('c1'), '>', 30000::double precision,
  'a walk closing the U against my land encloses the inside (counted as loop area)');
select is((pg_temp.cell_at(1, 99, 99)).activity_id, pg_temp.id('c1'), 'the closing activity claims the inside');

-- 2. A gap: the closing walk stops 60 m short of the land ------------------------------------------------------
select pg_temp.u('u2', 2, 2, 0);
select pg_temp.close('c2', 2, 2, 60, 99);
select pg_temp.capture('u2');
select pg_temp.capture('c2');
select is(pg_temp.loop_m2('c2'), 0::double precision, 'a fence with a 60 m gap encloses nothing');
select is(pg_temp.cell_at(2, 99, 99), null::public.cells, 'the inside stays unclaimed');

-- 3. Ending 25 m short joins the land (pause_join_distance_m) ----------------------------------------------------
select pg_temp.u('u3', 3, 3, 0);
select pg_temp.close('c3', 3, 3, 60, 124);
select pg_temp.capture('u3');
select pg_temp.capture('c3');
select cmp_ok(pg_temp.loop_m2('c3'), '>', 30000::double precision, 'a walk ending 25 m from my land still closes');

-- 4. Land a rival took (before the closing walk) breaks the fence ------------------------------------------------
select pg_temp.u('u4', 4, 4, 0);
select pg_temp.middle('r4', 4, 5, 30, 150);
select pg_temp.close('c4', 4, 4, 60);
select pg_temp.capture('u4');
select pg_temp.capture('r4');
select is((pg_temp.cell_at(4, 198.8, 99)).owner_id, pg_temp.player(5), 'the rival crossed the east side');
select pg_temp.capture('c4');
select is(pg_temp.loop_m2('c4'), 0::double precision, 'a fence with land taken by a rival encloses nothing');

-- 5. Rival cells inside are taken, whatever order the server runs the activities in ------------------------------
-- Square 5: U, the rival's walk inside, then the closing walk, captured in that order.
select pg_temp.u('u5', 5, 6, 0);
select pg_temp.middle('r5', 5, 7, 30, 50);
select pg_temp.close('c5', 5, 6, 60);
select pg_temp.capture('u5');
select pg_temp.capture('r5');
select pg_temp.capture('c5');
-- Square 6: the same walks, the rival's uploaded last.
select pg_temp.u('u6', 6, 8, 0);
select pg_temp.middle('r6', 6, 9, 30, 50);
select pg_temp.close('c6', 6, 8, 60);
select pg_temp.capture('u6');
select pg_temp.capture('c6');
select pg_temp.capture('r6');
select cmp_ok((select taken from results where name = 'c5'), '>', 0, 'the closing walk takes the rival cells inside');
select cmp_ok((select too_late from results where name = 'r6'), '>', 0, 'an older rival walk uploaded late is too late');
select is(
  array[pg_temp.inside_cells(5, 7), pg_temp.inside_cells(6, 9)],
  array[0, 0]::bigint[],
  'either order, the rival holds nothing inside'
);
select is(
  array[pg_temp.inside_cells(5, 6), pg_temp.inside_cells(6, 8)],
  array[pg_temp.inside_total(5), pg_temp.inside_total(6)],
  'either order, I hold every cell inside'
);

-- 6. Re-running the closing activity gives the same result -------------------------------------------------------
select is(
  (select row(r.captured, r.kept, r.taken, r.too_late) from private.capture_activity(pg_temp.id('c5')) r),
  (select row(captured, kept, taken, too_late) from results where name = 'c5'),
  're-running the closing activity records the same outcomes'
);

-- 7. A privacy zone inside the enclosure is cut out --------------------------------------------------------------
insert into public.privacy_zones (owner_id, lat, lng, radius_m)
select pg_temp.player(10), extensions.st_y(q::extensions.geometry), extensions.st_x(q::extensions.geometry), 40
  from extensions.st_project(extensions.st_project(pg_temp.corner(7), 99, radians(90)), 99, radians(0)) q;
select pg_temp.u('u7', 7, 10, 0);
select pg_temp.close('c7', 7, 10, 60);
select pg_temp.capture('u7');
select pg_temp.capture('c7');
select is(pg_temp.cell_at(7, 99, 99), null::public.cells, 'no cell inside my zone is claimed');
select ok(pg_temp.loop_m2('c7') between 25000 and pg_temp.loop_m2('c1') - 4000,
  'the enclosure is the inside minus the zone');

-- 8. One activity closes against land from two earlier ones ------------------------------------------------------
select pg_temp.start('l8', pg_temp.corner(8), 0, 0, 0);
select pg_temp.leg('l8', 90, 142);
select pg_temp.leg('l8', 0, 142);
select pg_temp.store('l8', 11);
select pg_temp.start('t8', pg_temp.corner(8), 198.8, 198.8, 30);
select pg_temp.leg('t8', 270, 142);
select pg_temp.store('t8', 11);
select pg_temp.close('c8', 8, 11, 60);
select pg_temp.capture('l8');
select pg_temp.capture('t8');
select pg_temp.capture('c8');
select ok(pg_temp.loop_m2('l8') = 0 and pg_temp.loop_m2('t8') = 0 and pg_temp.loop_m2('c8') > 30000,
  'a walk closes against the land of two open activities');

-- 9. A hole my land already had is not new ---------------------------------------------------------------------
-- A closed square, a rival's walk through its middle, then my walk along the south side (on my land).
select pg_temp.start('u9', pg_temp.corner(9), 0, 0, 0);
select pg_temp.leg('u9', 90, 142);
select pg_temp.leg('u9', 0, 142);
select pg_temp.leg('u9', 270, 142);
select pg_temp.leg('u9', 180, 142);
select pg_temp.store('u9', 12);
select pg_temp.middle('r9', 9, 13, 30, 50);
select pg_temp.start('s9', pg_temp.corner(9), 20, 0, 60);
select pg_temp.leg('s9', 90, 110);
select pg_temp.store('s9', 12);
select pg_temp.capture('u9');
select pg_temp.capture('r9');
select pg_temp.capture('s9');
select is((select taken from results where name = 's9'), 0, 'walking on my land does not re-enclose an old hole');
select cmp_ok(pg_temp.inside_cells(9, 13), '>', 0::bigint, 'the rival keeps the patch inside my land');

-- 10. A link that encloses nothing claims nothing ----------------------------------------------------------------
-- A walk north, then one starting 20 m beyond its end (within the join distance) and going on north.
select pg_temp.start('s10', pg_temp.corner(10), 0, 0, 0);
select pg_temp.leg('s10', 0, 72);
select pg_temp.store('s10', 14);
select pg_temp.start('n10', pg_temp.corner(10), 0, 120.8, 60);
select pg_temp.leg('n10', 0, 72);
select pg_temp.store('n10', 14);
select pg_temp.capture('s10');
select pg_temp.capture('n10');
select is(pg_temp.loop_m2('n10'), 0::double precision, 'a walk near my land that fences nothing encloses nothing');
select is(pg_temp.cell_at(10, 0, 110.8), null::public.cells, 'the 20 m between the walks stays unclaimed');

-- 11. The phone reads only its own cells around it ----------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.my_cells_near(double precision, double precision, double precision)',
                             'execute'),
  'signed-out clients cannot read cells'
);
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.player(1))::text, true);
select is(
  (select cardinality(m.cx) from public.my_cells_near(31.6009, 74.331, 500) m),
  (select count(*)::integer from public.cells c where c.owner_id = pg_temp.player(1)),
  'my cells near my square are all mine and all there'
);
select throws_ok(
  $$select * from public.my_cells_near(31.6, 74.33, 5000)$$, '22023', 'bad point or radius',
  'the radius is capped at 3 km'
);
reset role;

select * from finish();
rollback;
