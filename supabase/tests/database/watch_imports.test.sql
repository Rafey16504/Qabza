-- Watch imports (step 26): Health Connect workouts from trusted apps go through upload_activity like a recording,
-- earn like one (same capture job), are refused from unknown apps, and never overlap an activity the player has.
begin;
select plan(17);

select ok(
  not has_column_privilege('authenticated', 'public.activities', 'source', 'update')
    and not has_column_privilege('authenticated', 'public.activities', 'source_app', 'update'),
  'clients cannot write source or source_app directly'
);
select ok(
  not has_table_privilege('authenticated', 'private.trusted_import_apps', 'select'),
  'clients cannot read the trusted list table directly'
);
select ok(
  not has_function_privilege('anon', 'public.import_apps()', 'execute'),
  'anon cannot list import apps'
);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
       ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

-- 30 fixes heading north, one a second from start_ms, no accuracy (watches often send none).
create function pg_temp.payload(start_ms bigint)
returns jsonb
language sql
as $$
  select jsonb_agg(jsonb_build_object(
           'tsMs', start_ms + i * 1000, 'lat', 31.6 + i * 0.00001, 'lng', 74.3, 'accuracyM', null,
           'speedMps', null, 'mocked', false, 'segment', 0) order by i)
    from generate_series(0, 29) i
$$;

set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select ok(
  (select count(*) from public.import_apps() where app_id = 'com.garmin.android.apps.connectmobile') = 1,
  'a signed-in player can list the trusted apps'
);

create temporary table uploaded (label text primary key, id uuid, client_id uuid);

-- A phone recording from 1764500000000 to +29 s.
insert into uploaded
select 'phone', r.id, null
  from public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500029000,
                              pg_temp.payload(1764500000000)) r;

-- An import an hour later.
insert into uploaded
select 'import', r.id, '33333333-3333-4333-8333-333333333333'
  from public.upload_activity('33333333-3333-4333-8333-333333333333', 'run', 1764503600000, 1764503629000,
                              pg_temp.payload(1764503600000), null, 'Morning run', null, 'health_connect',
                              'com.garmin.android.apps.connectmobile') r;

select is(
  (select row(a.source::text, a.source_app, a.name, a.point_count, a.flags::text)
     from public.activities a where a.id = (select id from uploaded where label = 'import')),
  row('health_connect'::text, 'com.garmin.android.apps.connectmobile'::text, 'Morning run'::text, 30, '{}'::text),
  'an import from a trusted app is stored with its source, unflagged'
);
select ok(
  (select a.accuracies_m[1] = 10 and a.accuracies_m[30] = 10 from public.activities a
    where a.id = (select id from uploaded where label = 'import')),
  'an import''s unknown accuracy is stored as the configured value, so capture keeps its fixes'
);
select is(
  (select row(a.source::text, a.source_app) from public.activities a
    where a.id = (select id from uploaded where label = 'phone')),
  row('phone'::text, null::text),
  'a phone upload defaults to source phone'
);
reset role;
select ok(
  exists (select 1 from private.capture_jobs j where j.activity_id = (select id from uploaded where label = 'import')),
  'an import is queued for capture like a recording'
);
set local role authenticated;

select is(
  (select r.id from public.upload_activity('33333333-3333-4333-8333-333333333333', 'run', 1764503600000,
                                           1764503629000, pg_temp.payload(1764503600000), null, null, null,
                                           'health_connect', 'com.garmin.android.apps.connectmobile') r),
  (select id from uploaded where label = 'import'),
  'a retry of an import returns the stored activity (not an overlap)'
);

select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764500010000, 1764500039000,
                                  pg_temp.payload(1764500010000), null, null, null, 'health_connect',
                                  'com.sec.android.app.shealth')$$,
  '23P01', null,
  'an import overlapping a phone recording is refused'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'run', 1764503620000, 1764503649000,
                                  pg_temp.payload(1764503620000), null, null, null, 'health_connect',
                                  'com.fitbit.FitbitMobile')$$,
  '23P01', null,
  'an import overlapping another import is refused'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764510000000, 1764510029000,
                                  pg_temp.payload(1764510000000), null, null, null, 'health_connect',
                                  'com.example.fakegps')$$,
  '22023', null,
  'an import from an app not on the list is refused'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764510000000, 1764510029000,
                                  pg_temp.payload(1764510000000), '[{"segment":0,"kind":"foot"}]', null, null,
                                  'health_connect', 'com.garmin.android.apps.connectmobile')$$,
  '22023', null,
  'an import carries no motion hints'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764510000000, 1764510029000,
                                  pg_temp.payload(1764510000000), null, null, null, 'phone', 'com.example.app')$$,
  '22023', null,
  'a phone recording names no source app'
);

select is(
  (select count(*)::integer from json_array_elements(public.export_my_data() -> 'activities') e
    where e ->> 'source' = 'health_connect' and e ->> 'source_app' = 'com.garmin.android.apps.connectmobile'),
  1,
  'the export includes the source'
);

-- Overlap is per player: Bob can import the same hour.
select set_config('request.jwt.claims',
                  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select lives_ok(
  $$select public.upload_activity(gen_random_uuid(), 'run', 1764503600000, 1764503629000,
                                  pg_temp.payload(1764503600000), null, null, null, 'health_connect',
                                  'com.garmin.android.apps.connectmobile')$$,
  'another player''s import at the same time is fine'
);
select is(
  (select count(*)::integer from public.activities where source_app is not null),
  1,
  'another player cannot read Alice''s imports'
);

select * from finish();
rollback;
