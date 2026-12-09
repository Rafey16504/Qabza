-- Planned routes (step 21): save / rename / list / delete owner-only, input limits, privacy zones cut routes (at save
-- and retroactively), and the projected capture (new / taken / mine, loops, zones, no writes).
begin;
select plan(39);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  has_function_privilege('authenticated', 'public.save_route(text, public.activity_type, boolean, jsonb)', 'execute')
    and has_function_privilege('authenticated', 'public.rename_route(uuid, text)', 'execute')
    and has_function_privilege('authenticated', 'public.my_routes()', 'execute')
    and has_function_privilege('authenticated', 'public.project_route_capture(jsonb, public.activity_type)', 'execute'),
  'signed-in players can save, rename, list and project routes'
);
select ok(
  not has_function_privilege('anon', 'public.save_route(text, public.activity_type, boolean, jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.rename_route(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'public.my_routes()', 'execute')
    and not has_function_privilege('anon', 'public.project_route_capture(jsonb, public.activity_type)', 'execute')
    and not has_table_privilege('anon', 'public.routes', 'select'),
  'anon can do none of it'
);
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('save_route', 'rename_route', 'my_routes', 'project_route_capture')
       and p.prosecdef
  ),
  'the public RPCs are security invoker'
);
select ok(
  not has_table_privilege('authenticated', 'public.routes', 'insert')
    and not has_table_privilege('authenticated', 'public.routes', 'update')
    and not has_function_privilege('authenticated', 'private.line_loops(extensions.geometry, double precision, double precision)', 'execute'),
  'clients cannot insert or update routes directly, nor call the maths helpers'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.routes'::regclass),
  'RLS is on for routes'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
       ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_id), true);
$$;

-- ~950 m east along a street; a closed ~200 m square; a short line used for the "fully inside a zone" case.
create function pg_temp.line() returns jsonb language sql as $$ select '[[74.30, 31.50], [74.31, 31.50]]'::jsonb $$;
create function pg_temp.square() returns jsonb language sql as $$
  select '[[74.35, 31.50], [74.352, 31.50], [74.352, 31.502], [74.35, 31.502], [74.35, 31.50]]'::jsonb
$$;
create function pg_temp.short() returns jsonb language sql as $$
  select '[[74.40, 31.50], [74.4005, 31.50]]'::jsonb
$$;

-- Save ---------------------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');

select lives_ok($$select public.save_route('  Canal  ', 'walk', false, pg_temp.line())$$, 'a player saves a route');
select lives_ok($$select public.save_route('Block', 'run', true, pg_temp.square())$$, 'and a closed loop');
select lives_ok($$select public.save_route('Short', 'walk', false, pg_temp.short())$$, 'and a short one');

select is((select name from public.my_routes() where name = 'Canal'), 'Canal', 'the name is trimmed');
select ok(
  (select distance_m between 940 and 960 and not loop_closed and not snapped
     from public.my_routes() where name = 'Canal'),
  'distance is measured on the server; a straight line closes no loop'
);
select ok(
  (select loop_closed and snapped and activity_type = 'run' from public.my_routes() where name = 'Block'),
  'a square closes a loop'
);
select is(
  (select path->>'type' from public.my_routes() where name = 'Canal'), 'MultiLineString',
  'my_routes returns the path as GeoJSON'
);
select is((select count(*)::integer from public.my_routes()), 3, 'my_routes lists the player''s routes');

select throws_ok($$select public.save_route(' ', 'walk', false, pg_temp.line())$$, '22023', null, 'a name is required');
select throws_ok($$select public.save_route('x', 'walk', false, '[[74.3, 31.5]]')$$, '22023', null,
  'a route needs two points');
select throws_ok($$select public.save_route('x', 'walk', false, '[[74.3, 31.5], [74.3, 31.5]]')$$, '22023', null,
  'two equal points are not a route');
select throws_ok($$select public.save_route('x', 'walk', false, '[[74.3, 31.5], [200, 31.5]]')$$, '22023', null,
  'points out of range are refused');
select throws_ok($$select public.save_route('x', 'walk', false, '[[74.3, 31.5], [74.3, 32.5]]')$$, '22023', null,
  'a route over the length limit is refused');
select throws_ok($$select public.save_route('x', 'walk', false, '{"a": 1}')$$, '22023', null,
  'a path must be an array of [lng, lat]');

-- Owner-only ---------------------------------------------------------------------------------------------------
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select is_empty('select 1 from public.my_routes()', 'another player sees none of them through my_routes');
select is_empty('select 1 from public.routes', 'nor by reading the table');
reset role;
create temporary table alice_route as select id from public.routes where name = 'Canal';
grant select on alice_route to authenticated;
set local role authenticated;
select throws_ok(
  $$select public.rename_route((select id from alice_route), 'Mine now')$$,
  'P0002', null, 'another player cannot rename it'
);
delete from public.routes where id = (select id from alice_route);
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select is((select count(*)::integer from public.my_routes()), 3, 'nor delete it');

select is(public.rename_route((select id from alice_route), ' Canal path '), 'Canal path', 'the owner renames it');
select throws_ok($$select public.rename_route((select id from alice_route), '')$$, '22023', null,
  'a blank name is refused');

-- Projected capture --------------------------------------------------------------------------------------------
select ok(
  (select new_m2 > 0 and new_m2 = covered_m2 and taken_m2 = 0 and mine_m2 = 0 and distance_m between 940 and 960
          and not loop_closed and loop_area_m2 = 0
     from public.project_route_capture(pg_temp.line())),
  'on unclaimed ground everything is new'
);

-- Alice owns the even columns of the corridor, Bob the odd ones.
reset role;
insert into public.cells (cx, cy, owner_id, captured_at)
select ac.cx, ac.cy,
       case when ac.cx % 2 = 0 then '11111111-1111-4111-8111-111111111111'::uuid
            else '22222222-2222-4222-8222-222222222222'::uuid end,
       now() - interval '1 day'
  from private.area_cells(private.line_corridor(private.route_line(pg_temp.line()), 10)) ac;
create temporary table cells_before as select * from public.cells
 where owner_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222');
set local role authenticated;

select ok(
  (select new_m2 = 0 and taken_m2 > 0 and mine_m2 > 0 and taken_m2 + mine_m2 = covered_m2
     from public.project_route_capture(pg_temp.line())),
  'owned ground splits into taken (others) and already mine'
);
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
create temporary table bob_view as select * from public.project_route_capture(pg_temp.line());
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select ok(
  (select p.taken_m2 = b.mine_m2 and p.mine_m2 = b.taken_m2
     from public.project_route_capture(pg_temp.line()) p, bob_view b),
  'what is mine for one player is taken for the other'
);
select ok(
  (select loop_closed and loop_area_m2 > 30000 and covered_m2 >= loop_area_m2
     from public.project_route_capture(pg_temp.square(), 'run')),
  'a closed loop projects its enclosed area too'
);
select ok(
  (select covered_m2 < loop_area_m2 * 1.05 from public.project_route_capture(pg_temp.square(), 'run')),
  'a closed loop projects its enclosed area without the strip outside it (step 41, as capture does)'
);
select ok(
  (select distance_m < 50 and covered_m2 = 0 and not loop_closed from public.project_route_capture(pg_temp.short())),
  'a route under min_capture_distance_m projects nothing, like a recording that short'
);
reset role;
select set_eq(
  $$select * from public.cells where owner_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')$$,
  'select * from cells_before', 'projecting writes nothing'
);

-- Privacy zones ------------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
create temporary table before_zone as select * from public.project_route_capture(pg_temp.line());
select lives_ok($$select public.add_privacy_zone(31.50, 74.30, 200)$$, 'Alice marks home at the start of Canal');
select lives_ok($$select public.add_privacy_zone(31.50, 74.4002, 200)$$, 'and a zone over the whole short route');

select ok(
  (select distance_m between 740 and 770 from public.my_routes() where name = 'Canal path'),
  'a new zone cuts the start off a saved route'
);
select is_empty($$select 1 from public.my_routes() where name = 'Short'$$, 'a route left with nothing is deleted');
select throws_ok($$select public.save_route('Home', 'walk', false, pg_temp.short())$$, '22023', null,
  'a route entirely inside a zone cannot be saved');
select ok(
  (select p.covered_m2 < b.covered_m2 from public.project_route_capture(pg_temp.line()) p, before_zone b),
  'the projection leaves the zones out'
);

-- Limit --------------------------------------------------------------------------------------------------------
reset role;
update private.route_config set max_routes_per_player = 2;
set local role authenticated;
select throws_ok($$select public.save_route('Third', 'walk', false, pg_temp.line())$$, '23514', null,
  'a player keeps at most max_routes_per_player routes');

select * from finish();
rollback;
