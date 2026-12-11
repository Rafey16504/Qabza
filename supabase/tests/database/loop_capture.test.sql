-- Loop (enclosed area) capture (private.trail_loops, private.capture_area, private.capture_activity) on synthetic
-- fixtures around Lahore. Step 41: a loop earns its enclosed area without the corridor's outer strip; tails keep theirs.
-- Phase B device check: a loop takes every square at least a quarter inside it (private.loop_cells), and its recorded
-- area is those squares'.
begin;
select plan(33);

-- Shape and privileges -----------------------------------------------------------------------------------------
select is(
  (select array_agg(loop_close_distance_m || '/' || min_loop_area_m2 order by activity_type) from private.capture_config),
  array['20/0', '20/0', '20/0', '20/0'],
  'every activity type closes loops within 20 m, with no minimum loop area'
);
select ok(
  not has_function_privilege('authenticated', 'private.trail_loops(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.capture_activity(uuid)', 'execute')
    and not has_function_privilege('anon', 'private.capture_activity(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.trail_capture(uuid)', 'execute')
    and not has_function_privilege('authenticated',
      'private.loop_cells(extensions.geometry, extensions.geometry)', 'execute')
    and not has_function_privilege('authenticated',
      'private.capture_area(extensions.geometry, extensions.geometry, double precision, double precision)', 'execute'),
  'clients cannot run loop capture'
);
select ok(
  has_column_privilege('authenticated', 'public.activities', 'loop_area_m2', 'select')
    and not has_column_privilege('authenticated', 'public.activities', 'loop_area_m2', 'update'),
  'owners can read an activity''s loop area but not write it'
);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');

-- Fixture builder (as in corridor_capture.test.sql) ---------------------------------------------------------------
create temporary table pts (
  act text, i integer, seg integer default 0, lng double precision, lat double precision, ts_ms bigint, acc real
);

-- n fixes from (lat, lng) heading `az_deg`, one every second, step_m apart.
create function pg_temp.track(
  p_act text, p_lat double precision, p_lng double precision, p_az_deg double precision,
  p_n integer, p_step_m double precision default 1.4
)
returns void
language sql
as $$
  insert into pts (act, i, lng, lat, ts_ms, acc)
  select p_act, g,
         extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         1764500000000 + g * 1000::bigint, 5
    from generate_series(0, p_n - 1) g,
         extensions.st_project(
           extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, g * p_step_m, radians(p_az_deg)
         ) p;
$$;

-- n more fixes continuing a fixture from its last fix, heading `az_deg`.
create function pg_temp.leg(p_act text, p_az_deg double precision, p_n integer, p_step_m double precision default 1.4)
returns void
language sql
as $$
  insert into pts (act, i, seg, lng, lat, ts_ms, acc)
  select p_act, l.i + g, l.seg,
         extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         l.ts_ms + g * 1000::bigint, 5
    from (select * from pts where act = p_act order by i desc limit 1) l,
         generate_series(1, p_n) g,
         extensions.st_project(
           extensions.st_point(l.lng, l.lat, 4326)::extensions.geography, g * p_step_m, radians(p_az_deg)
         ) p;
$$;

-- An anticlockwise square from the fixture's last fix: east, north, west, then south (`short_n` fixes short).
create function pg_temp.square(p_act text, p_n integer, p_short_n integer default 0)
returns void
language plpgsql
as $$
begin
  perform pg_temp.leg(p_act, 90, p_n);
  perform pg_temp.leg(p_act, 0, p_n);
  perform pg_temp.leg(p_act, 270, p_n);
  perform pg_temp.leg(p_act, 180, p_n - p_short_n);
end;
$$;

create function pg_temp.store(p_act text)
returns uuid
language sql
as $$
  with lines as (
    select seg, extensions.st_makeline(extensions.st_makepointm(lng, lat, ts_ms) order by i) g
      from pts where act = p_act group by seg
  ), trail as (
    select extensions.st_setsrid(extensions.st_multi(extensions.st_collect(g order by seg)), 4326) g from lines
  )
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  select '11111111-1111-4111-8111-111111111111', gen_random_uuid(), 'walk',
         to_timestamp((select min(ts_ms) from pts where act = p_act) / 1000.0),
         to_timestamp((select max(ts_ms) from pts where act = p_act) / 1000.0),
         trail.g::extensions.geography,
         (select array_agg(acc order by seg, i) from pts where act = p_act),
         (select count(*) from pts where act = p_act),
         extensions.st_length(trail.g::extensions.geography)
    from trail
  returning id;
$$;

-- The point `east_m` east and `north_m` north of (lat, lng).
create function pg_temp.at(p_lat double precision, p_lng double precision, p_east_m double precision, p_north_m double precision)
returns extensions.geometry
language sql
as $$
  select extensions.st_project(
           extensions.st_project(extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_east_m, radians(90)),
           p_north_m, 0
         )::extensions.geometry;
$$;

-- Whether the cell holding a point was covered by an activity.
create function pg_temp.covers(p_activity uuid, p_pt extensions.geometry)
returns boolean
language sql
as $$
  select exists (
    select 1 from private.activity_captures ac
     where ac.activity_id = p_activity and extensions.st_intersects(private.cell_geom(ac.cx, ac.cy), p_pt)
  );
$$;

create temporary table acts (name text primary key, id uuid);
create temporary table results (name text primary key, captured integer, kept integer, taken integer, too_late integer);

create function pg_temp.id(p_name text) returns uuid language sql as $$ select id from acts where name = p_name $$;
create function pg_temp.loop_area(p_name text)
returns double precision
language sql
as $$ select loop_area_m2 from public.activities where id = (select id from acts where name = p_name) $$;


-- Simple loop: a 198.8 m square (142 steps of 1.4 m a side), back to the start ------------------------------------
select pg_temp.track('loop', 31.6, 74.3, 90, 1);
select pg_temp.square('loop', 142);
insert into acts select 'loop', pg_temp.store('loop');
insert into results select 'loop', * from private.capture_activity(pg_temp.id('loop'));

select is(
  pg_temp.loop_area('loop'), (select captured * 100.0 from results where name = 'loop')::double precision,
  'a simple loop''s recorded area is the squares it took ("Enclosed by loops" = "Covered in total")'
);
select ok(pg_temp.covers(pg_temp.id('loop'), pg_temp.at(31.6, 74.3, 100, 100)), 'the middle of a loop is captured');
select cmp_ok(
  -- On a grid aligned with this square's sides each edge is at most 2.5 m too wide or 7.5 m too narrow.
  abs((select captured from results where name = 'loop') * 100.0 - 198.8 ^ 2) / 198.8 ^ 2, '<', 0.06,
  'captured cells cover the loop and no strip outside it'
);
-- Every square of the grid around an activity's loops against the share of it they cover, the slow plain way.
create function pg_temp.wrong_squares(p_name text)
returns integer
language sql
as $$
  with loops as (
    select extensions.st_transform(private.trail_loops(pg_temp.id(p_name)), 6933) as g
  ), squares as (
    select x, y, extensions.st_area(extensions.st_intersection(
             loops.g, extensions.st_makeenvelope(x * 10, y * 10, x * 10 + 10, y * 10 + 10, 6933))) as covered_m2
      from loops,
           generate_series(floor(extensions.st_xmin(g) / 10)::integer - 1, floor(extensions.st_xmax(g) / 10)::integer + 1) x,
           generate_series(floor(extensions.st_ymin(g) / 10)::integer - 1, floor(extensions.st_ymax(g) / 10)::integer + 1) y
  )
  select count(*)::integer
    from squares s
    left join private.activity_captures ac
      on ac.activity_id = pg_temp.id(p_name) and ac.cx = s.x and ac.cy = s.y
   where (s.covered_m2 >= 25) <> (ac.cx is not null);
$$;
select is(
  pg_temp.wrong_squares('loop'), 0,
  'a loop takes exactly the squares at least a quarter inside it: no one else''s land is left inside the line'
);
select ok(
  not pg_temp.covers(pg_temp.id('loop'), pg_temp.at(31.6, 74.3, 100, -8))
    and not pg_temp.covers(pg_temp.id('loop'), pg_temp.at(31.6, 74.3, 207, 100)),
  'ground 8 m outside the loop''s edge is not captured (the corridor used to reach 10 m out)'
);

-- Idempotency.
select is(
  (select row(r.*)::text from private.capture_activity(pg_temp.id('loop')) r),
  (select row(captured, kept, taken, too_late)::text from results where name = 'loop'),
  're-running a loop activity returns the same outcome'
);
select is(
  pg_temp.loop_area('loop'),
  (select captured * 100.0 from results where name = 'loop')::double precision,
  're-running a loop activity records the same area'
);

-- The minimum-area knob: a loop smaller than min_loop_area_m2 earns only its corridor.
update private.capture_config set min_loop_area_m2 = 50000 where activity_type = 'walk';
select ok(private.trail_loops(pg_temp.id('loop')) is null, 'a loop under min_loop_area_m2 is not captured');
update private.capture_config set min_loop_area_m2 = 0 where activity_type = 'walk';

-- Figure-eight: two 100 m squares meeting where the route crosses itself ------------------------------------------
select pg_temp.track('eight', 31.61, 74.3, 90, 1);
select pg_temp.leg('eight', 90, 71);   -- east, north, west back over the start
select pg_temp.leg('eight', 0, 71);
select pg_temp.leg('eight', 270, 71);
select pg_temp.leg('eight', 180, 142); -- south through the crossing and on: the second lobe
select pg_temp.leg('eight', 270, 71);
select pg_temp.leg('eight', 0, 71);
select pg_temp.leg('eight', 90, 71);
insert into acts select 'eight', pg_temp.store('eight');
select private.capture_activity(pg_temp.id('eight'));

select is(
  extensions.st_numgeometries(private.trail_loops(pg_temp.id('eight'))), 2,
  'a figure-eight gives two areas'
);
select cmp_ok(
  abs(pg_temp.loop_area('eight') - 2 * 99.4 ^ 2) / (2 * 99.4 ^ 2), '<', 0.03::double precision,
  'a figure-eight records both areas'
);
select ok(
  pg_temp.covers(pg_temp.id('eight'), pg_temp.at(31.61, 74.3, 50, 50))
    and pg_temp.covers(pg_temp.id('eight'), pg_temp.at(31.61, 74.3, -50, -50)),
  'both lobes of a figure-eight are captured'
);
select ok(
  not pg_temp.covers(pg_temp.id('eight'), pg_temp.at(31.61, 74.3, -50, 50)),
  'the corners outside a figure-eight are not'
);

-- Drift at closure: the route ends 15 m short of its start and drifts 10 m sideways over its last fixes --------------
select pg_temp.track('drift', 31.62, 74.3, 90, 1);
select pg_temp.square('drift', 142, 11);
-- Fix k of the last five moves 2k m west (2.4 m/s steps at most: plausible, so nothing is split off).
update pts
   set lng = extensions.st_x(extensions.st_project(
               extensions.st_point(lng, lat, 4326)::extensions.geography, 2 * (pts.i - m.i + 5), radians(270)
             )::extensions.geometry)
  from (select max(i) as i from pts where act = 'drift') m
 where act = 'drift' and pts.i > m.i - 5;
insert into acts select 'drift', pg_temp.store('drift');
select private.capture_activity(pg_temp.id('drift'));

select cmp_ok(
  abs(pg_temp.loop_area('drift') - 198.8 ^ 2) / 198.8 ^ 2, '<', 0.08::double precision,
  'a loop that ends within 20 m of its start (with drift) still closes'
);
select is(pg_temp.wrong_squares('drift'), 0, 'a drifting loop too takes exactly the squares a quarter inside it');
select ok(pg_temp.covers(pg_temp.id('drift'), pg_temp.at(31.62, 74.3, 100, 100)), 'its middle is captured');

-- Not closed: ends 30 m short of its start.
select pg_temp.track('open', 31.63, 74.3, 90, 1);
select pg_temp.square('open', 142, 22);
insert into acts select 'open', pg_temp.store('open');
select private.capture_activity(pg_temp.id('open'));
select ok(
  pg_temp.loop_area('open') = 0 and not pg_temp.covers(pg_temp.id('open'), pg_temp.at(31.63, 74.3, 100, 100)),
  'a route that ends 30 m from its start encloses nothing'
);

-- Tiny loop: a 14 m square (walked twice, to pass the 50 m minimum) sits inside its own corridor, so it earns the
-- same cells with no loop area ---------------
select pg_temp.track('tiny', 31.64, 74.3, 90, 1);
select pg_temp.square('tiny', 10, 0);
select pg_temp.square('tiny', 10, 0);
insert into acts select 'tiny', pg_temp.store('tiny');
select private.capture_activity(pg_temp.id('tiny'));
select is(pg_temp.loop_area('tiny'), 0::double precision, 'a loop smaller than the closing band records no area');
select ok(pg_temp.covers(pg_temp.id('tiny'), pg_temp.at(31.64, 74.3, 6, 6)), 'its middle is still captured by the corridor');

-- Loop + tail: 150 m of approach, then the 198.8 m square --------------------------------------------------------
select pg_temp.track('tail', 31.65, 74.3, 90, 108);
select pg_temp.square('tail', 142);
insert into acts select 'tail', pg_temp.store('tail');
select private.capture_activity(pg_temp.id('tail'));
select cmp_ok(
  abs(pg_temp.loop_area('tail') - 198.8 ^ 2) / 198.8 ^ 2, '<', 0.08::double precision,
  'a loop with a tail records only the loop''s area'
);
select ok(
  pg_temp.covers(pg_temp.id('tail'), pg_temp.at(31.65, 74.3, 75, 0))
    and not pg_temp.covers(pg_temp.id('tail'), pg_temp.at(31.65, 74.3, 75, 40)),
  'the tail keeps its corridor and nothing beside it'
);
select ok(
  (select bool_and(pg_temp.covers(pg_temp.id('tail'), pg_temp.at(31.65, 74.3, x, 0))) from unnest(array[75, 120, 140, 150]) x)
    and not pg_temp.covers(pg_temp.id('tail'), pg_temp.at(31.65, 74.3, 250, -8)),
  'the tail''s corridor runs all the way to the loop (step 54), the loop''s edge earns only inwards'
);

-- A pause resumed in place no longer breaks a loop (step 40): the last side is a new segment ----------------------
select pg_temp.track('paused', 31.66, 74.3, 90, 1);
select pg_temp.square('paused', 142);
update pts set seg = 1 where act = 'paused' and i > 3 * 142 + 1;
insert into acts select 'paused', pg_temp.store('paused');
select private.capture_activity(pg_temp.id('paused'));
select cmp_ok(
  abs(pg_temp.loop_area('paused') - 198.8 ^ 2) / 198.8 ^ 2, '<', 0.08::double precision,
  'a loop closed across a pause resumed in place encloses the square (pause_joins.test.sql has the rest)'
);

-- Laps: the 198.8 m square three times, wandering up to 4 m (slow GPS drift), claims about one loop ---------------
select pg_temp.track('laps', 31.67, 74.3, 90, 1);
select pg_temp.square('laps', 142);
select pg_temp.square('laps', 142);
select pg_temp.square('laps', 142);
update pts
   set lng = extensions.st_x(d.g), lat = extensions.st_y(d.g)
  from (select p.i, extensions.st_project(
                      extensions.st_project(extensions.st_point(p.lng, p.lat, 4326)::extensions.geography,
                                            4 * sin(p.i / 150.0), radians(90)),
                      4 * sin(p.i / 230.0), 0
                    )::extensions.geometry as g
          from pts p where p.act = 'laps') d
 where pts.act = 'laps' and pts.i = d.i;
insert into acts select 'laps', pg_temp.store('laps');
insert into results select 'laps', * from private.capture_activity(pg_temp.id('laps'));

-- The loop follows the innermost lap, so drift trims it a little but never grows it.
select ok(
  pg_temp.loop_area('laps') between 0.9 * 198.8 ^ 2 and 198.8 ^ 2,
  'three drifting laps record one loop''s area at most (drift only trims its inner edge)'
);
select cmp_ok(
  abs((select captured from results where name = 'laps') - (select captured from results where name = 'loop'))::numeric
    / (select captured from results where name = 'loop'), '<', 0.05,
  'three drifting laps claim about the cells of one lap (each cell once, no ring from the drift)'
);
select ok(
  not pg_temp.covers(pg_temp.id('laps'), pg_temp.at(31.67, 74.3, 100, -10))
    and pg_temp.covers(pg_temp.id('laps'), pg_temp.at(31.67, 74.3, 100, 100)),
  'laps claim the middle and nothing 10 m outside'
);

-- Privacy zones: a square whose centre is in a zone is never claimed, also where a quarter of it is outside ---------
insert into public.privacy_zones (owner_id, label, lat, lng, radius_m)
select '11111111-1111-4111-8111-111111111111', 'in', extensions.st_y(p), extensions.st_x(p), 100
  from pg_temp.at(31.68, 74.3, 150, 150) p;
-- A 300 m square round the zone.
select pg_temp.track('zoned', 31.68, 74.3, 90, 1);
select pg_temp.square('zoned', 214);
insert into acts select 'zoned', pg_temp.store('zoned');
select ok(
  (select captured from private.capture_activity(pg_temp.id('zoned'))) > 500, 'a loop around a privacy zone is captured'
);
create temporary table zoned as
  with z as (
    select private.zone_area('11111111-1111-4111-8111-111111111111') as area
  )
  select lc.cx, lc.cy,
         extensions.st_intersects(z.area, extensions.st_centroid(private.cell_geom(lc.cx, lc.cy))) as in_zone
    from z, private.loop_cells(private.trail_loops(pg_temp.id('zoned')), null) lc;
select cmp_ok(
  (select count(*)::integer from zoned where in_zone), '>', 0,
  'some squares have their centre in the zone and a quarter of them in the rest of the loop'
);
select is(
  (select count(*)::integer from private.activity_captures ac join zoned z using (cx, cy)
    where ac.activity_id = pg_temp.id('zoned') and z.in_zone),
  0, 'none of them is claimed'
);

-- A planned route projects the same squares -----------------------------------------------------------------------
create function pg_temp.planned()
returns jsonb
language sql
as $$
  select jsonb_agg(jsonb_build_array(extensions.st_x(p), extensions.st_y(p)) order by n)
    from (values (1, 0, 0), (2, 93, 11), (3, 85, 104), (4, -8, 97), (5, 0, 0)) v (n, e, nth)
    cross join lateral pg_temp.at(31.69, 74.3, e, nth) p;
$$;
create temporary table planned as
  select count(*) * 100.0 as m2
    from private.loop_cells(private.line_loops(private.route_line(pg_temp.planned()), 20, 0), null);
grant select on planned to authenticated;
create temporary table path as select pg_temp.planned() as path;
grant select on path to authenticated;
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';
select ok(
  (select p.loop_area_m2 = planned.m2 and p.covered_m2 = planned.m2 and p.loop_closed
     from planned, path, public.project_route_capture(path.path, 'walk'::public.activity_type) p),
  'a planned loop projects the squares a quarter inside it, the same for "enclosed" and "covered"'
);
reset role;

-- capture_area on its own: no loops = the corridor; loops alone = the loops ---------------------------------------
select ok(
  extensions.st_equals(
    private.capture_area(private.route_line('[[74.30, 31.50], [74.31, 31.50]]'::jsonb), null, 10, 10),
    private.line_corridor(private.route_line('[[74.30, 31.50], [74.31, 31.50]]'::jsonb), 10)
  ),
  'with no loop, the capture area is the corridor'
);

select * from finish();
rollback;
