-- Step 48: the step total stored on an activity through upload_activity (phone recordings on foot only; a bad count
-- is dropped, never a failed upload), and shown back by my_activity, my_stats and the export.
begin;
select plan(12);

select has_column('public', 'activities', 'steps', 'activities has a steps column');
select ok(
  not has_function_privilege('anon', 'private.set_upload_steps(uuid, integer)', 'execute')
    and (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
          where oid = 'private.set_upload_steps(uuid, integer)'::regprocedure),
  'the steps helper is definer with an empty search_path and closed to anon'
);
select ok(
  not has_column_privilege('authenticated', 'public.activities', 'steps', 'update'),
  'clients cannot change steps directly'
);

insert into auth.users (id, email) values
  ('48484848-4848-4848-8848-484848484848', 'steps@example.test'),
  ('48484848-4848-4848-8848-000000000002', 'other@example.test');

-- One 29 s, ~111 m trail per activity, shifted in time so they don't overlap.
create temporary table fixture (payload jsonb);
insert into fixture values ($$[
  {"tsMs": 1764500001000, "lat": 31.500, "lng": 74.300, "accuracyM": 5, "speedMps": 1.2, "segment": 0},
  {"tsMs": 1764500030000, "lat": 31.501, "lng": 74.300, "accuracyM": 5, "speedMps": 1.2, "segment": 0}
]$$);
create function pg_temp.shifted(p_ms bigint) returns jsonb language sql as $f$
  select jsonb_agg(jsonb_set(p, '{tsMs}', to_jsonb((p ->> 'tsMs')::bigint + p_ms)))
    from fixture, jsonb_array_elements(payload) p
$f$;
grant select on fixture to authenticated;
grant execute on function pg_temp.shifted(bigint) to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"48484848-4848-4848-8848-484848484848","role":"authenticated"}', true);

-- A 60 s walk with 90 steps; a ride with steps; a run claiming more than 9 steps a second; a hybrid without a count.
select public.upload_activity('48000000-0000-4000-8000-000000000001', 'walk', 1764500000000, 1764500060000,
  pg_temp.shifted(0), steps => 90);
select public.upload_activity('48000000-0000-4000-8000-000000000002', 'cycle', 1764500100000, 1764500160000,
  pg_temp.shifted(100000), steps => 90);
select public.upload_activity('48000000-0000-4000-8000-000000000003', 'run', 1764500200000, 1764500260000,
  pg_temp.shifted(200000), steps => 5000);
select public.upload_activity('48000000-0000-4000-8000-000000000004', 'hybrid', 1764500300000, 1764500360000,
  pg_temp.shifted(300000));

select results_eq(
  $$select client_id::text, steps from public.activities order by client_id$$,
  $$values ('48000000-0000-4000-8000-000000000001', 90),
           ('48000000-0000-4000-8000-000000000002', null),
           ('48000000-0000-4000-8000-000000000003', null),
           ('48000000-0000-4000-8000-000000000004', null)$$,
  'a walk keeps its count; a ride, an impossible count and no count store null'
);

select public.upload_activity('48000000-0000-4000-8000-000000000001', 'walk', 1764500000000, 1764500060000,
  pg_temp.shifted(0), steps => 120);
select is(
  (select steps from public.activities where client_id = '48000000-0000-4000-8000-000000000001'),
  90, 'a retry keeps the first count'
);

select is(
  (select m.steps from public.activities a, public.my_activity(a.id) m
    where a.client_id = '48000000-0000-4000-8000-000000000001'),
  90, 'my_activity returns the count'
);
select is((select steps from public.my_stats()), 90::bigint, 'my_stats sums the counts');
select is(
  (select count(*) from json_array_elements(public.export_my_data() -> 'activities') e
    where (e ->> 'steps')::int = 90),
  1::bigint, 'the export carries the count'
);

select throws_ok(
  $$select public.upload_activity('48000000-0000-4000-8000-000000000005', 'walk', 1764500400000, 1764500460000,
      pg_temp.shifted(400000), source => 'healthkit', source_app => 'com.apple.health', steps => 90)$$,
  '22023', 'imports carry no step count', 'an import with a step count is refused'
);

select private.set_upload_steps(
  (select id from public.activities where client_id = '48000000-0000-4000-8000-000000000001'), 50);
select is(
  (select steps from public.activities where client_id = '48000000-0000-4000-8000-000000000001'),
  90, 'calling the helper again never changes a stored count'
);

select set_config('request.jwt.claims', '{"sub":"48484848-4848-4848-8848-000000000002","role":"authenticated"}', true);
select is((select steps from public.my_stats()), 0::bigint, 'another player has no steps');
select is_empty($$select steps from public.activities$$, 'another player reads no activity');

select * from finish();
rollback;
