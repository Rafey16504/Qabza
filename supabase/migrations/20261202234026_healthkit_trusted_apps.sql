-- Step 29: apps whose HealthKit workouts may be imported (iOS bundle ids). Owner's call (2026-12-03): the watch makers'
-- apps, like Health Connect, plus Strava. Apple Watch workouts come from per-device sources
-- (com.apple.health.<device id>), which the phone reports as 'com.apple.health'. Bundle ids are re-checked against real
-- workouts on a device (26b-3).

comment on table private.trusted_import_apps is
  'Watch / fitness apps whose Health Connect (package name) or HealthKit (bundle id) workouts may be imported. '
  'Ids to re-check on a device (26b-3).';

insert into private.trusted_import_apps (source, app_id, name) values
  ('healthkit', 'com.apple.health', 'Apple Watch'),
  ('healthkit', 'com.garmin.connect.mobile', 'Garmin Connect'),
  ('healthkit', 'fi.polar.polarflow', 'Polar Flow'),
  ('healthkit', 'com.sports-tracker.suunto.iphone', 'Suunto'),
  ('healthkit', 'com.coros.coros', 'COROS'),
  ('healthkit', 'com.huawei.iossporthealth', 'Huawei Health'),
  ('healthkit', 'com.huami.watch', 'Zepp'),
  ('healthkit', 'com.withings.wiScaleNG', 'Withings'),
  ('healthkit', 'com.strava.stravaride', 'Strava');
