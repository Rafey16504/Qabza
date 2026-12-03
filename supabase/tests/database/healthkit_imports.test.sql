-- HealthKit imports (step 29): a second source with its own trusted list (iOS bundle ids, Strava included); the same
-- trust and overlap rules as Health Connect, and an Android package name doesn't pass as a HealthKit app.
begin;
select plan(6);

insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');

create function pg_temp.payload(start_ms bigint)
returns jsonb
language sql
as $$
  select jsonb_agg(jsonb_build_object(
           'tsMs', start_ms + i * 1000, 'lat', 31.6 + i * 0.00001, 'lng', 74.3, 'accuracyM', 5,
           'speedMps', null, 'mocked', false, 'segment', 0) order by i)
    from generate_series(0, 29) i
$$;

set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select ok(
  (select count(*) from public.import_apps()
    where source = 'healthkit' and app_id in ('com.apple.health', 'com.strava.stravaride')) = 2,
  'the HealthKit list has the Apple Watch and Strava'
);

select lives_ok(
  $$select public.upload_activity('44444444-4444-4444-8444-444444444444', 'run', 1764503600000, 1764503629000,
                                  pg_temp.payload(1764503600000), null, 'Evening run', null, 'healthkit',
                                  'com.apple.health')$$,
  'an Apple Watch workout uploads'
);
select is(
  (select row(a.source::text, a.source_app) from public.activities a
    where a.client_id = '44444444-4444-4444-8444-444444444444'),
  row('healthkit'::text, 'com.apple.health'::text),
  'it is stored with the healthkit source'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'run', 1764510000000, 1764510029000,
                                  pg_temp.payload(1764510000000), null, null, null, 'healthkit',
                                  'com.example.fakegps')$$,
  '22023', null, 'an untrusted HealthKit app is refused'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'run', 1764520000000, 1764520029000,
                                  pg_temp.payload(1764520000000), null, null, null, 'healthkit',
                                  'com.garmin.android.apps.connectmobile')$$,
  '22023', null, 'a Health Connect package name is not a trusted HealthKit app'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'cycle', 1764503610000, 1764503639000,
                                  pg_temp.payload(1764503610000), null, null, null, 'healthkit',
                                  'com.strava.stravaride')$$,
  '23P01', null, 'an overlapping HealthKit import is refused'
);

select * from finish();
rollback;
