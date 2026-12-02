-- Progress (step 23): XP + streaks + levels, rivals (whose cells a capture took), personal bests, challenges and the
-- avatars bucket. Alice and Bob contest one street; Carol walks on her own street over several days.
begin;
select plan(37);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.my_progress()', 'execute')
    and not has_function_privilege('anon', 'public.my_rivals()', 'execute')
    and has_function_privilege('authenticated', 'public.my_progress()', 'execute')
    and has_function_privilege('authenticated', 'public.my_rivals()', 'execute'),
  'only signed-in players read progress and rivals'
);
select ok(
  not has_function_privilege('authenticated', 'private.contest_cells(uuid, integer[], integer[])', 'execute')
    and not has_function_privilege('authenticated', 'private.record_area_held_best()', 'execute'),
  'clients cannot run the contest rule or the bests trigger'
);
select ok(
  not has_table_privilege('authenticated', 'private.area_held_bests', 'select')
    and not has_table_privilege('authenticated', 'private.progress_config', 'select')
    and not has_function_privilege('authenticated', 'private.activity_xp(uuid)', 'execute'),
  'clients cannot read bests, tuning or another player''s XP directly'
);

-- XP formula ---------------------------------------------------------------------------------------------------
select is(private.activity_base_xp('done', '{}', 2000, 10000, 10000), 45::double precision,
  '10 XP/km + 10 XP per new hectare + 15 XP per taken hectare');
select is(private.activity_base_xp('done', '{vehicle_speed}', 2000, 10000, 10000), 0::double precision,
  'a flagged activity earns no XP');
select is(private.activity_base_xp('failed', '{}', 2000, 10000, 10000), 0::double precision,
  'an activity whose capture failed earns no XP');
select is(private.activity_base_xp('done', '{}', 0, 1000000, 0), 1000::double precision, 'land XP is uncapped');
select is(private.streak_multiplier(1), 1::double precision, 'the first day of a streak has no bonus');
select is(private.streak_multiplier(3), 1.2::double precision, '+10 % per earlier day in a row');
select is(private.streak_multiplier(30), 1.5::double precision, 'the streak bonus stops at +50 %');

-- Level curve --------------------------------------------------------------------------------------------------
select is(
  array(select private.level_threshold(l, 100, 1.2) from generate_series(1, 5) l),
  array[0, 100, 220, 364, 537]::bigint[],
  'each level costs 20 % more than the last, from 100 XP'
);
select is((select row(f.*)::text from private.level_for_xp(0, 100, 1.2) f), '(1,0,100)', '0 XP is level 1');
select is((select row(f.*)::text from private.level_for_xp(219, 100, 1.2) f), '(2,100,220)', 'just short of level 3');
select is((select row(f.*)::text from private.level_for_xp(220, 100, 1.2) f), '(3,220,364)', 'exactly level 3');
select is((select f.level from private.level_for_xp(3791349, 100, 1.2) f), 50, 'no top level');

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.test');
update public.profiles set display_name = 'Alice' where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set display_name = 'Bob' where id = '22222222-2222-4222-8222-222222222222';
update public.profiles set display_name = 'Carol' where id = '33333333-3333-4333-8333-333333333333';

create temporary table acts (name text primary key, id uuid);
grant select on acts to authenticated;

create function pg_temp.at(p_lat double precision, p_lng double precision, p_east_m double precision)
returns extensions.geography
language sql
as $$
  select extensions.st_project(extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_east_m, radians(90));
$$;

-- An activity walking east `p_steps` fixes of 1.4 m, one a second, ending `p_end_offset` after a fixed base time
-- (2025-11-30 15:53 in Pakistan).
create function pg_temp.walk(p_name text, p_owner uuid, p_lat double precision, p_steps integer, p_end_offset interval)
returns uuid
language plpgsql
as $$
declare
  t_end timestamptz := to_timestamp(1764500000) + p_end_offset;
  t0_ms double precision := extract(epoch from t_end) * 1000 - p_steps * 1000;
  pts extensions.geometry[] := array[]::extensions.geometry[];
  pos extensions.geography;
  trail extensions.geometry;
  new_id uuid;
begin
  for i in 0 .. p_steps loop
    pos := pg_temp.at(p_lat, 74.3, i * 1.4);
    pts := pts || extensions.st_makepointm(
      extensions.st_x(pos::extensions.geometry), extensions.st_y(pos::extensions.geometry), t0_ms + i * 1000);
  end loop;
  trail := extensions.st_setsrid(extensions.st_multi(extensions.st_makeline(pts)), 4326);
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  values (p_owner, gen_random_uuid(), 'walk', to_timestamp(t0_ms / 1000.0), t_end, trail::extensions.geography,
          array_fill(5::real, array[p_steps + 1]), p_steps + 1, extensions.st_length(trail::extensions.geography))
  returning id into new_id;
  insert into acts values (p_name, new_id);
  return new_id;
end;
$$;

create function pg_temp.id(p_name text) returns uuid language sql as $$ select id from acts where name = p_name $$;

-- What the worker does after capture: the result row (the bests trigger hears it), with the activity done.
create function pg_temp.finish(p_name text, p_new_m2 double precision, p_taken_m2 double precision)
returns void
language sql
as $$
  update public.activities set status = 'done' where id = pg_temp.id(p_name);
  insert into public.capture_results (activity_id, owner_id, status, covered_m2, new_m2, taken_m2)
  select a.id, a.owner_id, 'done', p_new_m2 + p_taken_m2, p_new_m2, p_taken_m2 from public.activities a
   where a.id = pg_temp.id(p_name);
$$;

create function pg_temp.as_user(p_id uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- Rivals: whose cells a capture took ----------------------------------------------------------------------------
select pg_temp.walk('a1', '11111111-1111-4111-8111-111111111111', 31.45, 140, '0');
select pg_temp.walk('b1', '22222222-2222-4222-8222-222222222222', 31.45, 70, '2 hours');
select private.capture_cells(pg_temp.id('a1'));
select pg_temp.finish('a1', (select count(*) * 100 from private.activity_captures where activity_id = pg_temp.id('a1')), 0);
select private.capture_cells(pg_temp.id('b1'));
select pg_temp.finish('b1', 0, (select count(*) * 100 from private.activity_captures where activity_id = pg_temp.id('b1')));

select ok(
  (select count(*) > 0 and bool_and(from_owner_id = '11111111-1111-4111-8111-111111111111')
     from private.activity_captures where activity_id = pg_temp.id('b1') and outcome = 'taken'),
  'a taken cell records whose it was'
);
select ok(
  (select bool_and(from_owner_id is null) from private.activity_captures
    where activity_id = pg_temp.id('a1')),
  'captured cells have no previous owner'
);
create temporary table b1_before as
  select cx, cy, outcome, from_owner_id from private.activity_captures where activity_id = pg_temp.id('b1');
select private.capture_cells(pg_temp.id('b1'));
select set_eq(
  $$ select cx, cy, outcome, from_owner_id from private.activity_captures where activity_id = pg_temp.id('b1') $$,
  $$ select * from b1_before $$,
  'a re-run keeps whose cells were taken'
);

select ok(
  (select best_m2 from private.area_held_bests where owner_id = '11111111-1111-4111-8111-111111111111')
    > (select count(*) * 100 from public.cells where owner_id = '11111111-1111-4111-8111-111111111111'),
  'most area held keeps the peak after cells are lost'
);

-- Carol: three days in a row, a gap, then one more; one flagged walk ---------------------------------------------
select pg_temp.walk('c1', '33333333-3333-4333-8333-333333333333', 31.46, 100, '0');
select pg_temp.walk('c2', '33333333-3333-4333-8333-333333333333', 31.46, 100, '1 day');
select pg_temp.walk('c3', '33333333-3333-4333-8333-333333333333', 31.46, 100, '2 days');
select pg_temp.walk('cf', '33333333-3333-4333-8333-333333333333', 31.47, 100, '3 days');
select pg_temp.walk('c5', '33333333-3333-4333-8333-333333333333', 31.46, 100, '4 days');
update public.activities set flags = '{vehicle_speed}' where id = pg_temp.id('cf');
update public.activities set loop_area_m2 = 2500 where id = pg_temp.id('c2');
select pg_temp.finish('c1', 10000, 0);
select pg_temp.finish('c2', 20000, 0);
select pg_temp.finish('c3', 0, 10000);
select pg_temp.finish('cf', 900000, 0);
select pg_temp.finish('c5', 0, 0);

select is(
  array(select x.streak_days from private.activity_xp('33333333-3333-4333-8333-333333333333') x
         join acts on acts.id = x.activity_id order by acts.name),
  array[1, 2, 3, 1, null]::integer[],
  'streak days run on consecutive active days; a flagged day breaks the run'
);
select is(
  (select x.xp from private.activity_xp('33333333-3333-4333-8333-333333333333') x where x.activity_id = pg_temp.id('c3')),
  round((140 * 0.01 + 15) * 1.2)::bigint,
  'day three of a streak earns +20 %'
);
select is(
  (select x.xp from private.activity_xp('33333333-3333-4333-8333-333333333333') x where x.activity_id = pg_temp.id('cf')),
  0::bigint,
  'the flagged walk earns nothing'
);

-- What the app reads ---------------------------------------------------------------------------------------------
create temporary table expected as
  select sum(x.xp)::bigint as xp from private.activity_xp('33333333-3333-4333-8333-333333333333') x;
grant select on expected to authenticated;
create temporary table expected_level as
  select row(f.*)::text as level from private.level_for_xp((select xp from expected), 100, 1.2) f;
grant select on expected_level to authenticated;
set local role authenticated;
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');

select is(
  (select xp from public.my_progress()),
  (select xp from expected),
  'XP is the sum over activities'
);
select is(
  (select row(level, level_xp, next_level_xp)::text from public.my_progress()),
  (select level from expected_level),
  'the level follows the curve'
);
select is((select streak_days from public.my_progress()), 0, 'a streak that ended long ago shows as 0');
select is(
  (select row(best_claim_m2, best_loop_m2)::text from public.my_progress()), '(20000,2500)',
  'bests: largest single claim and biggest loop, flagged activities excluded'
);
select is(
  (select row(first_loop_done, privacy_zone_done, profile_picture_done, planned_route_done)::text
     from public.my_progress()),
  '(t,f,f,f)',
  'first loop done; the other challenges not yet'
);

reset role;
insert into public.privacy_zones (owner_id, lat, lng, radius_m)
values ('33333333-3333-4333-8333-333333333333', 0, 0, 200);
insert into public.routes (owner_id, name, activity_type, snapped, path, distance_m, loop_closed)
values ('33333333-3333-4333-8333-333333333333', 'Plan', 'walk', false,
        'SRID=4326;MULTILINESTRING((74.3 31.5,74.301 31.5))', 95, false);
set local role authenticated;
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');

-- Avatars: only <your id>/avatar.jpg in the private bucket.
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', '22222222-2222-4222-8222-222222222222/avatar.jpg') $$,
  '42501', null, 'a player cannot upload another player''s avatar'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', '33333333-3333-4333-8333-333333333333/other.png') $$,
  '42501', null, 'only avatar.jpg in your own folder'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', '33333333-3333-4333-8333-333333333333/avatar.jpg') $$,
  'a player uploads their own avatar'
);
select is(
  (select row(privacy_zone_done, profile_picture_done, planned_route_done)::text from public.my_progress()),
  '(t,t,t)',
  'zone, picture and route challenges done'
);

select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select isnt_empty(
  $$ select * from storage.objects where bucket_id = 'avatars' $$, 'other players'' avatars are readable (step 24)'
);
select results_eq(
  $$ select direction, display_name from public.my_rivals() $$,
  $$ values ('took_yours', 'Bob') $$,
  'Alice sees Bob took her cells'
);
select ok((select area_m2 from public.my_rivals()) > 0, 'with the area taken');

select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select results_eq(
  $$ select direction, display_name from public.my_rivals() $$,
  $$ values ('took_from', 'Alice') $$,
  'Bob sees he took Alice''s cells'
);
select is(
  (select xp from public.my_progress())::double precision,
  (select round(distance_m / 100 + 15 * taken_m2 / 10000) from public.activities a
     join public.capture_results r on r.activity_id = a.id where a.id = pg_temp.id('b1'))::double precision,
  'Bob earns XP for the distance and the area he took'
);

reset role;
select is(
  (select row(public, file_size_limit, allowed_mime_types)::text from storage.buckets where id = 'avatars'),
  '(f,524288,{image/jpeg})',
  'avatars bucket: private, 512 KB, JPEG only'
);

select * from finish();
rollback;
