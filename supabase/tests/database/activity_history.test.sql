-- History and profile stats (step 13): owner-only list, detail and totals.
begin;
select plan(19);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  has_function_privilege('authenticated', 'public.my_activities(timestamptz, uuid, integer, text, public.activity_type, timestamptz, timestamptz)', 'execute')
    and has_function_privilege('authenticated', 'public.my_activity(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.my_stats()', 'execute'),
  'signed-in players can read their history and stats'
);
select ok(
  not has_function_privilege('anon', 'public.my_activities(timestamptz, uuid, integer, text, public.activity_type, timestamptz, timestamptz)', 'execute')
    and not has_function_privilege('anon', 'public.my_activity(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.my_stats()', 'execute'),
  'anon cannot call the history RPCs'
);
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('my_activities', 'my_activity', 'my_stats') and p.prosecdef
  ),
  'the history RPCs are security invoker (RLS decides what they see)'
);
select ok(
  pg_get_function_result('public.my_activity(uuid)'::regprocedure) not like '%owner%'
    and pg_get_function_result('public.my_activity(uuid)'::regprocedure) not like '%accurac%',
  'the detail returns no owner id or GPS accuracies'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'new@example.test');

-- An activity with two segments of the given fix offsets (seconds after its start), heading east from Islamabad.
create function pg_temp.activity(p_owner uuid, p_start timestamptz, p_seg1 int[], p_seg2 int[], p_id uuid)
returns uuid
language plpgsql
as $$
declare
  t0 double precision := extract(epoch from p_start) * 1000;
  trail extensions.geometry;
  n integer := cardinality(p_seg1) + cardinality(p_seg2);
begin
  trail := extensions.st_setsrid(extensions.st_collect(array[
    extensions.st_makeline(array(
      select extensions.st_makepointm(73.05 + s * 1e-5, 33.70, t0 + s * 1000) from unnest(p_seg1) s)),
    extensions.st_makeline(array(
      select extensions.st_makepointm(73.05 + s * 1e-5, 33.70, t0 + s * 1000) from unnest(p_seg2) s))
  ]), 4326);
  insert into public.activities
    (id, owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  values (p_id, p_owner, gen_random_uuid(), 'run', p_start,
          p_start + make_interval(secs => greatest(p_seg2[cardinality(p_seg2)], p_seg1[cardinality(p_seg1)])),
          extensions.st_multi(trail)::extensions.geography, array_fill(5::real, array[n]), n,
          extensions.st_length(trail::extensions.geography));
  return p_id;
end;
$$;

-- Alice: three activities (the middle one paused 100 s between segments) and two cells; Bob: one activity.
select pg_temp.activity('11111111-1111-4111-8111-111111111111', '2026-11-01 08:00+00', array[0, 60],
                        array[160, 220], 'aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.activity('11111111-1111-4111-8111-111111111111', '2026-11-02 08:00+00', array[0, 30],
                        array[40, 50], 'aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.activity('11111111-1111-4111-8111-111111111111', '2026-11-03 08:00+00', array[0, 10],
                        array[20, 30], 'aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.activity('22222222-2222-4222-8222-222222222222', '2026-11-04 08:00+00', array[0, 10],
                        array[20, 30], 'bbbbbbbb-0000-4000-8000-000000000001');
insert into public.capture_results
  (activity_id, owner_id, status, covered_m2, new_m2, taken_m2, too_late_m2, loop_area_m2)
values ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'done', 900, 500, 200, 100, 0);
insert into public.cells (cx, cy, owner_id, activity_id, captured_at)
values (1, 1, '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000001', now()),
       (1, 2, '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000001', now()),
       (1, 3, '22222222-2222-4222-8222-222222222222', 'bbbbbbbb-0000-4000-8000-000000000001', now());

-- As Alice -----------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select results_eq(
  'select id from public.my_activities()',
  $$ values ('aaaaaaaa-0000-4000-8000-000000000003'::uuid), ('aaaaaaaa-0000-4000-8000-000000000002'::uuid),
            ('aaaaaaaa-0000-4000-8000-000000000001'::uuid) $$,
  'the list holds only my activities, newest first'
);
select results_eq(
  $$ select id from public.my_activities(page_size => 2) $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000003'::uuid), ('aaaaaaaa-0000-4000-8000-000000000002'::uuid) $$,
  'page_size limits a page'
);
select results_eq(
  $$ select id from public.my_activities('2026-11-02 08:00+00', 'aaaaaaaa-0000-4000-8000-000000000002', 2) $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid) $$,
  'the next page starts after the last row seen'
);
select is(
  (select count(*) from public.my_activities(page_size => 1000))::integer, 3,
  'an oversized page_size is capped, not an error'
);
select is(
  (select moving_s from public.my_activities() where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  120::double precision,
  'moving time skips the pause between segments'
);
select is(
  (select row(new_m2, taken_m2)::text from public.my_activities() where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  '(500,200)',
  'a captured activity carries its new and taken area'
);
select ok(
  (select new_m2 is null and taken_m2 is null from public.my_activities()
    where id = 'aaaaaaaa-0000-4000-8000-000000000002'),
  'an activity not captured yet has no area'
);

select is(
  (select row(covered_m2, new_m2, taken_m2, too_late_m2)::text
     from public.my_activity('aaaaaaaa-0000-4000-8000-000000000001')),
  '(900,500,200,100)',
  'the detail carries the capture breakdown'
);
select is(
  (select trail ->> 'type' from public.my_activity('aaaaaaaa-0000-4000-8000-000000000001')),
  'MultiLineString',
  'the detail trail is a GeoJSON MultiLineString'
);
select is(
  (select json_array_length(trail -> 'coordinates') from public.my_activity('aaaaaaaa-0000-4000-8000-000000000001')),
  2,
  'each segment stays its own line (a pause is never bridged)'
);
select is(
  (select json_array_length(trail -> 'coordinates' -> 0 -> 0)
     from public.my_activity('aaaaaaaa-0000-4000-8000-000000000001')),
  2,
  'trail positions are lng/lat only (no fix times)'
);
select is_empty(
  $$ select 1 from public.my_activity('bbbbbbbb-0000-4000-8000-000000000001') $$,
  'someone else''s activity returns nothing'
);

select is(
  (select row(area_held_m2, activity_count)::text from public.my_stats()),
  '(200,3)',
  'stats: area held is my cells x 100 m2, and my activity count'
);
select ok(
  (select abs(distance_m - (select sum(distance_m) from public.my_activities())) < 1e-6 from public.my_stats()),
  'stats: total distance is the sum of my activities'
);

-- A player with nothing yet ------------------------------------------------------------------------------------
select set_config('request.jwt.claims',
                  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select is(
  (select row(area_held_m2, activity_count, distance_m)::text from public.my_stats()),
  '(0,0,0)',
  'a new player''s stats are zeros, not nulls'
);
reset role;

select * from finish();
rollback;
