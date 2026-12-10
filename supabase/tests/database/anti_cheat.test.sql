-- Anti-cheat basics (step 15): mocked fixes rejected at upload, vehicle-speed stretches and impossible accelerations
-- dropped by capture, and every one of them flagged on the activity (never silently).
begin;
select plan(31);

-- Shape, config and privileges ---------------------------------------------------------------------------------
select is(
  (select array_agg(activity_type || ':' || vehicle_speed_mps || '/' || vehicle_window_s || '/' || max_accel_mps2
                    || '/' || accel_window_s order by activity_type)
     from private.capture_config),
  array['walk:8.5/60/2/10', 'run:8.5/60/2/10', 'hybrid:8.5/60/2/10', 'cycle:13/60/2/10'],
  'vehicle speed per type (step 47: 8.5 m/s on foot), 60 s vehicle window, 2 m/s² over 10 s windows'
);
select ok(
  not has_function_privilege('authenticated',
        'private.trail_motion(extensions.geography, real[], public.activity_type, boolean)', 'execute')
    and not has_function_privilege('authenticated',
        'private.motion_flags(extensions.geography, real[], public.activity_type, boolean)', 'execute')
    and not has_function_privilege('authenticated', 'private.capture_result_flags()', 'execute'),
  'clients cannot run the motion checks'
);
select ok(
  not has_column_privilege('authenticated', 'public.activities', 'flags', 'update'),
  'clients cannot change an activity''s flags'
);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');

-- Fixture builder (as in corridor_capture.test.sql) ---------------------------------------------------------------
create temporary table pts (
  act text, i integer, seg integer default 0, lng double precision, lat double precision, ts_ms bigint, acc real
);

-- n fixes one second apart heading east from (31.5, 74.3); dist(i) is the distance along the way at fix i.
create function pg_temp.route(p_act text, p_n integer, p_dist text)
returns void
language plpgsql
as $$
begin
  execute format($f$
    insert into pts (act, i, lng, lat, ts_ms, acc)
    select %L, i, extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
           1764500000000 + i * 1000::bigint, 5
      from generate_series(0, %s - 1) i,
           extensions.st_project(extensions.st_point(74.3, 31.5, 4326)::extensions.geography, (%s), radians(90)) p
  $f$, p_act, p_n, p_dist);
end;
$$;

create function pg_temp.store(p_act text, p_type public.activity_type)
returns uuid
language sql
as $$
  with trail as (
    select extensions.st_setsrid(extensions.st_multi(
             extensions.st_makeline(extensions.st_makepointm(lng, lat, ts_ms) order by i)), 4326) g
      from pts where act = p_act
  )
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  select '11111111-1111-4111-8111-111111111111', gen_random_uuid(), p_type,
         to_timestamp((select min(ts_ms) from pts where act = p_act) / 1000.0),
         to_timestamp((select max(ts_ms) from pts where act = p_act) / 1000.0),
         trail.g::extensions.geography,
         (select array_agg(acc order by i) from pts where act = p_act),
         (select count(*) from pts where act = p_act),
         extensions.st_length(trail.g::extensions.geography)
    from trail
  returning id;
$$;

create function pg_temp.covers(p_activity uuid, p_act text, p_i integer)
returns boolean
language sql
as $$
  select exists (
    select 1
      from private.activity_captures ac, pts p
     where ac.activity_id = p_activity and p.act = p_act and p.i = p_i
       and extensions.st_intersects(private.cell_geom(ac.cx, ac.cy), extensions.st_point(p.lng, p.lat, 4326))
  );
$$;

create temporary table acts (name text primary key, id uuid);
create temporary table results (name text primary key, captured integer, kept integer, taken integer, too_late integer);

-- Honest activities raise nothing -----------------------------------------------------------------------------------

-- A walk at 1.4 m/s with every 7th fix thrown 8 m sideways (GPS jitter), and a run at 4 m/s.
select pg_temp.route('walk', 600, 'i * 1.4');
update pts
   set lat = lat + 8 / 111320.0
 where act = 'walk' and i % 7 = 3;
select pg_temp.route('run', 600, 'i * 4.0');
insert into acts values ('walk', pg_temp.store('walk', 'walk')), ('run', pg_temp.store('run', 'run'));
select is(
  (select array_agg(a.flags::text order by n.name) from acts n join public.activities a on a.id = n.id
    where n.name in ('walk', 'run')),
  array['{}', '{}'],
  'a jittery walk and a 4 m/s run raise no flag'
);
insert into results select 'walk', * from private.capture_activity((select id from acts where name = 'walk'));
select cmp_ok((select captured from results where name = 'walk'), '>', 75, 'the honest walk captures its corridor (840 m, at least one row of cells)');

-- Car trip: 5 minutes at 15 m/s recorded as a bike ride (each step is under cycling's 20 m/s step limit) -----------
select pg_temp.route('car', 300, 'i * 15.0');
insert into acts values ('car', pg_temp.store('car', 'cycle'));
select is(
  (select a.flags from public.activities a where a.id = (select id from acts where name = 'car')),
  '{vehicle_speed}'::public.activity_flag[],
  'a car trip is flagged as vehicle speed'
);
insert into results select 'car', * from private.capture_activity((select id from acts where name = 'car'));
select is((select captured from results where name = 'car'), 0, 'the car trip captures nothing');
select is(
  (select count(*)::integer from private.clean_trail((select id from acts where name = 'car'))),
  0,
  'clean_trail keeps no piece of the car trip'
);

-- Walk, drive, walk: 3 min at 1.4 m/s, 2 min at 15 m/s, 3 min at 1.4 m/s, as a bike ride --------------------------
select pg_temp.route('mixed', 480,
  '1.4 * least(i, 180) + 15 * greatest(0, least(i, 300) - 180) + 1.4 * greatest(0, i - 300)');
insert into acts values ('mixed', pg_temp.store('mixed', 'cycle'));
select is(
  (select a.flags from public.activities a where a.id = (select id from acts where name = 'mixed')),
  '{vehicle_speed}'::public.activity_flag[],
  'a ride with a drive in the middle is flagged as vehicle speed'
);
insert into results select 'mixed', * from private.capture_activity((select id from acts where name = 'mixed'));
select ok(pg_temp.covers((select id from acts where name = 'mixed'), 'mixed', 60), 'the walk before the drive counts');
select ok(pg_temp.covers((select id from acts where name = 'mixed'), 'mixed', 420), 'the walk after the drive counts');
select ok(
  not pg_temp.covers((select id from acts where name = 'mixed'), 'mixed', 240)
    and not pg_temp.covers((select id from acts where name = 'mixed'), 'mixed', 200)
    and not pg_temp.covers((select id from acts where name = 'mixed'), 'mixed', 290),
  'the drive earns nothing'
);
select ok(
  (select bool_and(m.vehicle) from public.activities a,
          private.trail_motion(a.trail, a.accuracies_m, a.type, a.motion_on_foot) m
    where a.id = (select id from acts where name = 'mixed') and m.ord between 200 and 280),
  'every fix in the middle of the drive is vehicle travel'
);

-- Teleport: a walk that jumps 400 m east at fix 150 and carries on ----------------------------------------------
select pg_temp.route('jump', 300, 'i * 1.4 + case when i >= 150 then 400 else 0 end');
insert into acts values ('jump', pg_temp.store('jump', 'walk'));
select is(
  (select a.flags from public.activities a where a.id = (select id from acts where name = 'jump')),
  '{impossible_acceleration}'::public.activity_flag[],
  'a teleport is flagged as impossible acceleration'
);
select ok(
  (select count(*) filter (where m.impossible_accel) between 10 and 25
          and bool_and(not m.impossible_accel) filter (where m.ord < 135 or m.ord > 166)
     from public.activities a, private.trail_motion(a.trail, a.accuracies_m, a.type, a.motion_on_foot) m
    where a.id = (select id from acts where name = 'jump')),
  'only the fixes within one accel window of the jump are caught'
);
insert into results select 'jump', * from private.capture_activity((select id from acts where name = 'jump'));
select ok(
  pg_temp.covers((select id from acts where name = 'jump'), 'jump', 60)
    and pg_temp.covers((select id from acts where name = 'jump'), 'jump', 250),
  'the walk on both sides of the jump still counts'
);

-- Re-processing gives the same result (flags and drops come from the stored trail).
select is(
  (select row(r.captured, r.kept) from private.capture_activity((select id from acts where name = 'mixed')) r),
  (select row(captured, kept) from results where name = 'mixed'),
  're-running capture on the flagged ride gives the same cells'
);

-- Mocked trails, uploaded through the RPC ------------------------------------------------------------------------
-- 80 fixes (88 m: over the minimum capture distance); `mocked` decides which ones the phone reported as mocked.
create function pg_temp.payload(p_mocked text)
returns jsonb
language plpgsql
as $$
declare
  result jsonb;
begin
  execute format($f$
    select jsonb_agg(jsonb_build_object(
             'tsMs', 1764500000000 + i * 1000, 'lat', 31.6 + i * 0.00001, 'lng', 74.3, 'accuracyM', 5,
             'speedMps', 1.1, 'segment', 0, 'mocked', (%s)) order by i)
      from generate_series(0, 79) i
  $f$, p_mocked) into result;
  return result;
end;
$$;

create temporary table uploads (name text primary key, payload jsonb);
insert into uploads values
  ('all', pg_temp.payload('true')),
  ('some', pg_temp.payload('i between 10 and 12')),
  ('none', pg_temp.payload('false')),
  ('garbage', jsonb_set(pg_temp.payload('false'), '{3,mocked}', '"maybe"'));
grant select on uploads to authenticated;

set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

create temporary table uploaded (name text primary key, id uuid, distance_m double precision);
grant all on uploaded to authenticated;
insert into uploaded
select u.name, r.id, r.distance_m
  from uploads u,
       public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500079000, u.payload) r
 where u.name in ('all', 'some', 'none');

select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500079000,
                                  (select payload from uploads where name = 'garbage'))$$,
  '22P02', null,
  'a mocked value that is not a boolean is refused'
);
select is(
  (select array_agg(a.flags::text order by u.name) from uploaded u join public.activities a on a.id = u.id),
  array['{mock_location}', '{}', '{mock_location}'],
  'any mocked fix flags the upload (all, none, some)'
);
select is(
  (select row(a.point_count, a.trail is null, a.accuracies_m is null, a.distance_m, a.moving_s, a.route is null)
     from public.activities a where a.id = (select id from uploaded where name = 'all')),
  row(0, true, true, 0::double precision, 0::double precision, true),
  'a fully mocked trail is stored without a single fix, flagged so the player is told why'
);
select is(
  (select row(a.point_count, extensions.st_numgeometries(a.trail::extensions.geometry), cardinality(a.accuracies_m))
     from public.activities a where a.id = (select id from uploaded where name = 'some')),
  row(77, 2, 77),
  'mocked fixes are dropped and the trail is split where they were'
);
select cmp_ok(
  (select distance_m from uploaded where name = 'some'), '<', (select distance_m from uploaded where name = 'none'),
  'the mocked stretch adds no distance'
);
select is(
  (select array_agg(f.flags::text order by f.id)
     from public.my_activities() f where f.id in (select id from uploaded where name in ('all', 'none'))),
  (select array_agg(a.flags::text order by a.id) from public.activities a
    where a.id in (select id from uploaded where name in ('all', 'none'))),
  'my_activities returns the flags'
);
select is(
  (select flags from public.my_activity((select id from uploaded where name = 'some'))),
  '{mock_location}'::public.activity_flag[],
  'my_activity returns the flags'
);
select is(
  (select e -> 'flags'
     from json_array_elements(public.export_my_data() -> 'activities') e
    where (e ->> 'id')::uuid = (select id from uploaded where name = 'all'))::text,
  '["mock_location"]',
  'the export carries the flags'
);

reset role;

-- Capture of a fully mocked upload, and the flags on its result ----------------------------------------------------
select is(
  (select row(r.captured, r.kept, r.taken, r.too_late)
     from private.capture_activity((select id from uploaded where name = 'all')) r),
  row(0, 0, 0, 0),
  'a fully mocked activity captures nothing'
);
-- The unmocked twin lies on the same street: drop its job so the worker doesn't defer behind it.
delete from private.capture_jobs where activity_id = (select id from uploaded where name = 'none');
select is(
  private.process_capture_job((select id from uploaded where name = 'some')),
  'done',
  'the worker processes a partly mocked activity'
);
select is(
  (select flags from public.capture_results where activity_id = (select id from uploaded where name = 'some')),
  '{mock_location}'::public.activity_flag[],
  'the capture result carries the activity''s flags for the summary'
);
select cmp_ok(
  (select covered_m2 from public.capture_results where activity_id = (select id from uploaded where name = 'some')),
  '>', 0::double precision,
  'the real fixes of a partly mocked activity still capture'
);

-- Flags are set from the full trail, before privacy zones strip it --------------------------------------------------
insert into public.privacy_zones (owner_id, lat, lng, radius_m)
select '11111111-1111-4111-8111-111111111111', lat, lng, 1000 from pts where act = 'car' and i = 100;
delete from pts where act = 'car2';
insert into pts select 'car2', i, seg, lng, lat, ts_ms, acc from pts where act = 'car';
insert into acts values ('car2', pg_temp.store('car2', 'cycle'));
select is(
  (select row(a.flags, a.point_count < 300)
     from public.activities a where a.id = (select id from acts where name = 'car2')),
  row('{vehicle_speed}'::public.activity_flag[], true),
  'a car trip through a privacy zone is still flagged'
);

-- An activity needs a trail unless every fix was mocked.
select throws_ok(
  $$insert into public.activities (owner_id, client_id, type, started_at, ended_at, point_count, distance_m)
    values ('11111111-1111-4111-8111-111111111111', gen_random_uuid(), 'walk', now(), now(), 0, 0)$$,
  '22023', 'an activity needs a trail',
  'an unflagged activity without a trail is refused'
);

select * from finish();
rollback;
