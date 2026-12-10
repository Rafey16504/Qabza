-- public.activities + public.upload_activity(): owner-only trails, idempotent uploads, server-side validation.
begin;
select plan(30);

-- Shape and privileges -----------------------------------------------------------------------------------------
select ok(
  (select prosecdef = false from pg_proc
    where oid = 'public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text, public.activity_source, text, text, text, integer)'::regprocedure),
  'public RPC is security invoker'
);
select ok(
  (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
    where oid = 'private.insert_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text)'::regprocedure),
  'private insert helper is security definer with an empty search_path'
);
select ok(
  not has_function_privilege('anon', 'public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text, public.activity_source, text, text, text, integer)', 'execute')
    and has_function_privilege('authenticated', 'public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text, public.activity_source, text, text, text, integer)', 'execute'),
  'only authenticated can call the RPC'
);
select ok(
  not has_function_privilege('authenticated', 'private.upload_points(jsonb)', 'execute'),
  'the point parser is not callable by clients'
);
select ok(
  not has_table_privilege('anon', 'public.activities', 'select')
    and not has_table_privilege('authenticated', 'public.activities', 'insert')
    and not has_table_privilege('authenticated', 'public.activities', 'update')
    and not has_table_privilege('authenticated', 'public.activities', 'delete'),
  'clients cannot write activities directly and anon cannot read them'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.activities'::regclass),
  'RLS is enabled'
);
select ok(
  exists (select 1 from pg_indexes where tablename = 'activities' and indexdef ilike '%using gist (trail)%'),
  'the trail has a GiST index'
);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

-- A synthetic trail: segment 0 runs 2 × 0.001° north, segment 1 is a single fix (dropped), segment 2 one more step.
create temporary table fixture (payload jsonb);
insert into fixture values ($$[
  {"tsMs": 1764500001000, "lat": 31.500, "lng": 74.300, "accuracyM": 5, "speedMps": 1.2, "segment": 0},
  {"tsMs": 1764500002000, "lat": 31.501, "lng": 74.300, "accuracyM": 6, "speedMps": 1.2, "segment": 0},
  {"tsMs": 1764500003000, "lat": 31.502, "lng": 74.300, "accuracyM": null, "speedMps": null, "segment": 0},
  {"tsMs": 1764500100000, "lat": 31.600, "lng": 74.400, "accuracyM": 8, "speedMps": 0, "segment": 1},
  {"tsMs": 1764500200000, "lat": 31.502, "lng": 74.300, "accuracyM": 4, "speedMps": 1, "segment": 2},
  {"tsMs": 1764500201000, "lat": 31.503, "lng": 74.300, "accuracyM": 4, "speedMps": 1, "segment": 2}
]$$);
grant select on fixture to authenticated;

-- Not signed in ---------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000001', 'walk', 1764500000000, 1764500300000,
      (select payload from fixture))$$,
  '42501', 'not signed in', 'a caller without a user id is rejected'
);
reset role;

-- Alice uploads -------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000001', 'walk', 1764500000000, 1764500300000,
      (select payload from fixture))$$,
  'a signed-in player can upload a trail'
);
select is(
  (select status::text from public.activities where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'pending', 'a new upload waits for the capture worker'
);
select ok(
  (select distance_m between 330 and 336 from public.activities
    where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'distance is computed server-side over the segments, never across the pause'
);
select results_eq(
  $$select point_count, cardinality(accuracies_m), extensions.st_numgeometries(trail::extensions.geometry)
      from public.activities where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  $$values (5, 5, 2)$$,
  'the single-fix segment is dropped; accuracies line up with the stored points'
);
select is(
  (select extensions.st_m(extensions.st_startpoint(extensions.st_geometryn(trail::extensions.geometry, 1)))
     from public.activities where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  1764500001000::double precision, 'fix times are kept as M values in epoch ms'
);

-- Idempotency: the same client id returns the stored row, even with a different body.
select is(
  (select r.id from public.upload_activity('aaaaaaaa-0000-4000-8000-000000000001', 'run', 1764500000000,
      1764500300000, '[]'::jsonb) r),
  (select id from public.activities where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  're-uploading the same client id returns the existing activity'
);
select is((select count(*)::int from public.activities), 1, 're-uploading creates nothing new');
select is(
  (select type::text from public.activities where client_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'walk', 'and changes nothing'
);

-- Validation rejects ------------------------------------------------------------------------------------------
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500000000, 1764500300000,
      '[{"tsMs": 1764500001000, "lat": 31.5, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0}]')$$,
  '22023', null, 'a single fix is rejected'
);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500000000, 1764500300000,
      '[{"tsMs": 1764500002000, "lat": 31.5, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0},
        {"tsMs": 1764500001000, "lat": 31.6, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0}]')$$,
  '22023', null, 'fixes going back in time are rejected'
);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500000000, 1764500300000,
      '[{"tsMs": 1764500001000, "lat": 95, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0},
        {"tsMs": 1764500002000, "lat": 31.6, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0}]')$$,
  '22023', null, 'an out-of-range latitude is rejected'
);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500000000, 1764500300000,
      '[{"tsMs": 1764500001000, "lat": 31.5, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 1},
        {"tsMs": 1764500002000, "lat": 31.6, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0}]')$$,
  '22023', null, 'a segment number going back is rejected'
);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500000000, 1764500300000,
      '[{"tsMs": 1764500001000, "lat": 31.5, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0},
        {"tsMs": 1764500002000, "lat": 31.6, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 1}]')$$,
  '22023', 'no segment has two fixes', 'a trail with no two-fix segment is rejected'
);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500001500, 1764500300000,
      (select payload from fixture))$$,
  '22023', null, 'fixes outside the activity span are rejected'
);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500300000, 1764500000000,
      (select payload from fixture))$$,
  '22023', null, 'an end before the start is rejected'
);
select throws_ok(
  format($$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500000000, %s,
      (select payload from fixture))$$, (extract(epoch from now() + interval '1 day') * 1000)::bigint),
  '22023', null, 'an end in the future is rejected'
);
select throws_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000002', 'walk', 1764500000000, 1764500300000,
      '[{"tsMs": 1764500001000, "lat": "north", "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0},
        {"tsMs": 1764500002000, "lat": 31.6, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0}]')$$,
  '22P02', null, 'a non-numeric coordinate is rejected'
);
select throws_ok(
  $$insert into public.activities (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m,
      point_count, distance_m)
    select owner_id, gen_random_uuid(), type, started_at, ended_at, trail, accuracies_m, point_count, 0
      from public.activities$$,
  '42501', null, 'a direct insert (forged distance) is refused'
);
reset role;

-- Bob ------------------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is_empty('select 1 from public.activities', 'other players cannot read a trail or its timestamps');
select lives_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-000000000001', 'cycle', 1764500000000, 1764500300000,
      (select payload from fixture))$$,
  'client ids are unique per owner, not globally'
);
select results_eq(
  'select type::text from public.activities', $$values ('cycle')$$, 'Bob sees only his own activity'
);
reset role;

-- Account deletion cascades.
delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
select is(
  (select count(*)::int from public.activities where owner_id = '11111111-1111-4111-8111-111111111111'),
  0, 'deleting the account deletes its trails'
);

select * from finish();
rollback;
