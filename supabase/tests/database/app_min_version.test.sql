-- Step 56: the minimum app version per platform, read signed out through public.app_min_version, and enforced by
-- upload_activity (QB426 under the minimum; builds that send no version are let in).
begin;
select plan(17);

-- Shape and privileges -----------------------------------------------------------------------------------------
select ok(
  (select relrowsecurity from pg_class where oid = 'private.app_min_versions'::regclass),
  'RLS is enabled on the minimum table'
);
select ok(
  not has_table_privilege('anon', 'private.app_min_versions', 'select')
    and not has_table_privilege('authenticated', 'private.app_min_versions', 'select')
    and not has_table_privilege('authenticated', 'private.app_min_versions', 'update'),
  'clients cannot read or change the table directly'
);
select ok(
  has_function_privilege('anon', 'public.app_min_version(text)', 'execute')
    and has_function_privilege('authenticated', 'public.app_min_version(text)', 'execute'),
  'anon and authenticated may read the minimum'
);
select ok(
  (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
    where oid = 'public.app_min_version(text)'::regprocedure),
  'the read is security definer with an empty search_path'
);
select ok(
  not has_function_privilege('anon', 'private.app_build_allowed(text, text)', 'execute')
    and not has_function_privilege('anon', 'private.version_parts(text)', 'execute')
    and not has_function_privilege('authenticated', 'private.version_parts(text)', 'execute'),
  'the private helpers are not callable by anon'
);
select ok(
  not has_function_privilege('anon', 'public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text, public.activity_source, text, text, text, integer)', 'execute'),
  'anon still cannot upload'
);

-- Version order ---------------------------------------------------------------------------------------------------
select ok(private.version_parts('1.10.0') > private.version_parts('1.9.0'), '1.10.0 is newer than 1.9.0');
select is(private.version_parts('1.7'), null, 'a version without three parts is not a version');

-- Reading the minimum signed out ------------------------------------------------------------------------------------
update private.app_min_versions set min_version = '1.7.0', store_url = '' where platform = 'android';
update private.app_min_versions set min_version = '1.6.0', store_url = 'https://apps.apple.com/app/id1' where platform = 'ios';

set local role anon;
select results_eq(
  $$select min_version, store_url from public.app_min_version('android')$$,
  $$values ('1.7.0'::text, ''::text)$$,
  'anon reads the Android minimum and an empty store link'
);
select results_eq(
  $$select min_version, store_url from public.app_min_version('ios')$$,
  $$values ('1.6.0'::text, 'https://apps.apple.com/app/id1'::text)$$,
  'anon reads the iOS minimum and its store link'
);
select is_empty($$select * from public.app_min_version('web')$$, 'an unknown platform gets no row');
reset role;

select throws_ok(
  $$update private.app_min_versions set store_url = 'http://example.test' where platform = 'android'$$,
  '23514', null, 'a store link must be https'
);

-- Uploads under the minimum -----------------------------------------------------------------------------------------
insert into auth.users (id, email) values ('56565656-5656-4565-8565-565656565656', 'old@example.test');

create temporary table fixture (payload jsonb);
insert into fixture values ($$[
  {"tsMs": 1764500001000, "lat": 31.500, "lng": 74.300, "accuracyM": 5, "speedMps": 1.2, "segment": 0},
  {"tsMs": 1764500030000, "lat": 31.501, "lng": 74.300, "accuracyM": 5, "speedMps": 1.2, "segment": 0}
]$$);
grant select on fixture to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"56565656-5656-4565-8565-565656565656","role":"authenticated"}', true);

select throws_ok(
  $$select public.upload_activity('56000000-0000-4000-8000-000000000001', 'walk', 1764500000000, 1764500060000,
      (select payload from fixture), app_platform => 'android', app_version => '1.6.9')$$,
  'QB426', null, 'a build under the minimum cannot upload'
);
select is(
  (select count(*)::int from public.activities where client_id = '56000000-0000-4000-8000-000000000001'),
  0, 'nothing is stored from the refused build'
);
select lives_ok(
  $$select public.upload_activity('56000000-0000-4000-8000-000000000002', 'walk', 1764500000000, 1764500060000,
      (select payload from fixture), app_platform => 'android', app_version => '1.10.0')$$,
  'a build at or over the minimum uploads'
);
select lives_ok(
  $$select public.upload_activity('56000000-0000-4000-8000-000000000003', 'walk', 1764500000000, 1764500060000,
      (select payload from fixture))$$,
  'a build from before step 56 (no version sent) still uploads'
);
select throws_ok(
  $$select public.upload_activity('56000000-0000-4000-8000-000000000004', 'walk', 1764500000000, 1764500060000,
      (select payload from fixture), app_platform => 'android', app_version => 'latest')$$,
  '22023', null, 'a malformed version is refused for good'
);
reset role;

select * from finish();
rollback;
