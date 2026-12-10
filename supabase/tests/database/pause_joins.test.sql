-- Step 40: a pause or a GPS gap no longer breaks a loop when the player resumes close to where they stopped
-- (private.clean_trail joins the pieces within capture_config.pause_join_distance_m), but never across fixes dropped
-- as cheating: vehicle stretches, impossible steps, mocked fixes, phone_vehicle segments (activities.trail_cuts_ms).
begin;
select plan(17);

select is(
  (select array_agg(pause_join_distance_m order by activity_type) from private.capture_config),
  array[30, 30, 30, 30]::double precision[],
  'every activity type joins a break resumed within 30 m'
);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');

-- Fixture builder (as in loop_capture.test.sql) -------------------------------------------------------------------
create temporary table pts (
  act text, i integer, seg integer default 0, lng double precision, lat double precision, ts_ms bigint, acc real
);

-- One fix at (lat, lng).
create function pg_temp.start(p_act text, p_lat double precision, p_lng double precision)
returns void
language sql
as $$
  insert into pts (act, i, lng, lat, ts_ms, acc) values (p_act, 0, p_lng, p_lat, 1764500000000, 5);
$$;

-- n more fixes from the fixture's last fix heading `az_deg`, one every second, step_m apart.
create function pg_temp.leg(p_act text, p_az_deg double precision, p_n integer, p_step_m double precision default 1.4)
returns void
language sql
as $$
  insert into pts (act, i, seg, lng, lat, ts_ms, acc)
  select p_act, l.i + g, l.seg,
         extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         l.ts_ms + g * 1000::bigint, 5
    from (select * from pts where act = p_act order by i desc limit 1) l,
         generate_series(1, p_n) g,
         extensions.st_project(
           extensions.st_point(l.lng, l.lat, 4326)::extensions.geography, g * p_step_m, radians(p_az_deg)
         ) p;
$$;

-- A break: the next fix comes `gap_s` later, `west_m` west of the last one, in a new segment (pause) or the same one.
create function pg_temp.resume(p_act text, p_gap_s integer, p_west_m double precision, p_pause boolean)
returns void
language sql
as $$
  insert into pts (act, i, seg, lng, lat, ts_ms, acc)
  select p_act, l.i + 1, l.seg + p_pause::integer,
         extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         l.ts_ms + p_gap_s * 1000::bigint, 5
    from (select * from pts where act = p_act order by i desc limit 1) l,
         extensions.st_project(extensions.st_point(l.lng, l.lat, 4326)::extensions.geography, p_west_m, radians(270)) p;
$$;

-- A 198.8 m anticlockwise square (142 steps a side) broken halfway along the north side by `breaker`; the rest of the
-- north side is `skip_steps` shorter (a resume farther west has already covered them).
create function pg_temp.broken_square(p_act text, p_breaker text, p_skip_steps integer default 0)
returns void
language plpgsql
as $$
begin
  perform pg_temp.start(p_act, 31.6, 74.3);
  perform pg_temp.leg(p_act, 90, 142);
  perform pg_temp.leg(p_act, 0, 142);
  perform pg_temp.leg(p_act, 270, 71);
  execute p_breaker;
  perform pg_temp.leg(p_act, 270, 71 - p_skip_steps);
  perform pg_temp.leg(p_act, 180, 142);
end;
$$;

create function pg_temp.store(p_act text)
returns uuid
language sql
as $$
  with lines as (
    select seg, extensions.st_makeline(extensions.st_makepointm(lng, lat, ts_ms) order by i) g
      from pts where act = p_act group by seg
  ), trail as (
    select extensions.st_setsrid(extensions.st_multi(extensions.st_collect(g order by seg)), 4326) g from lines
  )
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  select '11111111-1111-4111-8111-111111111111', gen_random_uuid(), 'walk',
         to_timestamp((select min(ts_ms) from pts where act = p_act) / 1000.0),
         to_timestamp((select max(ts_ms) from pts where act = p_act) / 1000.0),
         trail.g::extensions.geography,
         (select array_agg(acc order by seg, i) from pts where act = p_act),
         (select count(*) from pts where act = p_act),
         extensions.st_length(trail.g::extensions.geography)
    from trail
  returning id;
$$;

create temporary table acts (name text primary key, id uuid);
create function pg_temp.id(p_name text) returns uuid language sql as $$ select id from acts where name = p_name $$;
create function pg_temp.loop_m2(p_name text)
returns double precision
language sql
as $$ select coalesce(extensions.st_area(private.trail_loops(pg_temp.id(p_name))::extensions.geography), 0) $$;
create function pg_temp.pieces(p_name text)
returns bigint
language sql
as $$ select count(*) from private.clean_trail(pg_temp.id(p_name)) $$;

-- Fixtures ---------------------------------------------------------------------------------------------------------
-- Paused for 5 minutes and resumed where the pause began.
select pg_temp.broken_square('paused', $$select pg_temp.resume('paused', 300, 0, true)$$);
insert into acts select 'paused', pg_temp.store('paused');
-- Paused and resumed 100 m farther west: the north side has a 100 m hole, so nothing encloses.
select pg_temp.broken_square('far', $$select pg_temp.resume('far', 300, 100, true)$$, 71);
insert into acts select 'far', pg_temp.store('far');
-- Resumed 25 m away: within the join distance.
select pg_temp.broken_square('near', $$select pg_temp.resume('near', 300, 25, true)$$, 18);
insert into acts select 'near', pg_temp.store('near');
-- No pause: 60 s without a fix (screen off, no signal), the walk goes on from the same place.
select pg_temp.broken_square('gap', $$select pg_temp.resume('gap', 60, 0, false)$$);
insert into acts select 'gap', pg_temp.store('gap');
-- A drive in the middle: 40 s standing, 60 s north at 15 m/s and 60 s back, 40 s standing, then the walk goes on.
select pg_temp.broken_square('drive', $$
  select pg_temp.leg('drive', 0, 40, 0), pg_temp.leg('drive', 0, 60, 15), pg_temp.leg('drive', 180, 60, 15),
         pg_temp.leg('drive', 0, 40, 0)
$$);
insert into acts select 'drive', pg_temp.store('drive');
-- The paused walk again, three times: with an upload cut (a mocked or phone_vehicle stretch) inside the pause; stored
-- before step 40 (no cuts recorded) with a mock_location flag; stored before step 40 with no upload flags.
insert into acts select 'cut', pg_temp.store('paused');
update public.activities
   set trail_cuts_ms = array[(select ts_ms + 100000 from pts where act = 'paused' and i = 355)]
 where id = pg_temp.id('cut');
insert into acts select 'old_mocked', pg_temp.store('paused');
update public.activities set trail_cuts_ms = null, flags = '{mock_location}' where id = pg_temp.id('old_mocked');
insert into acts select 'old_clean', pg_temp.store('paused');
update public.activities set trail_cuts_ms = null where id = pg_temp.id('old_clean');

-- Joins ------------------------------------------------------------------------------------------------------------
select is(pg_temp.pieces('paused'), 1::bigint, 'a pause resumed in place joins the two pieces');
select cmp_ok(abs(pg_temp.loop_m2('paused') - 198.8 ^ 2) / 198.8 ^ 2, '<', 0.05::double precision,
              'the paused loop encloses the whole square');
select is(pg_temp.pieces('near'), 1::bigint, 'a pause resumed 25 m away joins');
select cmp_ok(pg_temp.loop_m2('near'), '>', (0.9 * 198.8 ^ 2)::double precision, 'the loop resumed 25 m away encloses');
select is(pg_temp.pieces('gap'), 1::bigint, 'a GPS gap resumed in place joins');
select cmp_ok(abs(pg_temp.loop_m2('gap') - 198.8 ^ 2) / 198.8 ^ 2, '<', 0.05::double precision,
              'the loop with a GPS gap encloses the whole square');
select is(pg_temp.pieces('old_clean'), 1::bigint, 'an activity stored before step 40 without upload flags joins');

-- No joins ---------------------------------------------------------------------------------------------------------
select is(pg_temp.pieces('far'), 2::bigint, 'a pause resumed 100 m away stays two pieces');
select is(pg_temp.loop_m2('far'), 0::double precision, 'the loop resumed 100 m away encloses nothing');
select is(pg_temp.pieces('drive'), 2::bigint, 'a drive is never bridged, even back to the same place');
select is(pg_temp.loop_m2('drive'), 0::double precision, 'the loop with a drive in it encloses nothing');
select is(pg_temp.loop_m2('cut'), 0::double precision, 'an upload cut (mocked or phone_vehicle) is never bridged');
select is(pg_temp.loop_m2('old_mocked'), 0::double precision,
          'an activity stored before step 40 with upload drops never joins (its cuts are unknown)');

-- Upload records the cuts ------------------------------------------------------------------------------------------
-- 40 fixes north: segment 0 for i < 10, a mocked run at 12..14 in segment 1, segment 2 (a phone vehicle hint) for
-- 20..29, segment 3 for 30..39.
set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
create temporary table uploaded (label text primary key, id uuid);
insert into uploaded
select 'cuts', r.id
  from public.upload_activity(
         gen_random_uuid(), 'walk', 1764500000000, 1764500039000,
         (select jsonb_agg(jsonb_build_object(
                   'tsMs', 1764500000000 + i * 1000, 'lat', 31.6 + i * 0.00001, 'lng', 74.3, 'accuracyM', 5,
                   'segment', i / 10, 'mocked', i between 12 and 14) order by i)
            from generate_series(0, 39) i),
         '[{"segment":2,"kind":"vehicle"}]') r;
insert into uploaded
select 'plain', r.id
  from public.upload_activity(
         gen_random_uuid(), 'walk', 1764500000000, 1764500019000,
         (select jsonb_agg(jsonb_build_object(
                   'tsMs', 1764500000000 + i * 1000, 'lat', 31.6 + i * 0.00001, 'lng', 74.3, 'accuracyM', 5,
                   'segment', i / 10) order by i)
            from generate_series(0, 19) i)) r;
reset role;

select is(
  (select trail_cuts_ms from public.activities where id = (select id from uploaded where label = 'cuts')),
  array[1764500012000, 1764500020000]::bigint[],
  'upload records where each mocked or phone_vehicle run begins'
);
select is(
  (select trail_cuts_ms from public.activities where id = (select id from uploaded where label = 'plain')),
  '{}'::bigint[],
  'an upload with nothing dropped records no cuts'
);

-- Retention: the cuts go with the raw trail ------------------------------------------------------------------------
delete from private.capture_jobs where activity_id = pg_temp.id('cut');
update public.activities set ended_at = now() - interval '40 days', started_at = now() - interval '40 days 1 hour'
 where id = pg_temp.id('cut');
select private.expire_raw_trails();
select ok(
  (select trail is null and trail_cuts_ms is null from public.activities where id = pg_temp.id('cut')),
  'expiring a raw trail deletes its cut times too'
);

select * from finish();
rollback;
