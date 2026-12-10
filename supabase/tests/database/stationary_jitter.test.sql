-- Step 26b-4 item 10: standing still claims nothing. private.clean_trail drops fixes within the accuracy radius
-- (capture_config.jitter_min_radius_m .. jitter_max_radius_m) of the last kept fix, so GPS jitter never extends the
-- trail, and an activity whose cleaned trail is shorter than capture_config.min_capture_distance_m captures nothing
-- (its inbox reason is too_short). Pause joins (step 40) are decided before jitter is dropped, so they still work.
begin;
select plan(13);

select is(
  (select array_agg(array[jitter_min_radius_m, jitter_max_radius_m, min_capture_distance_m] order by activity_type)
     from private.capture_config),
  array[[5, 15, 50], [5, 15, 50], [5, 15, 50], [5, 15, 50]]::double precision[],
  'every activity type drops jitter within 5–15 m and claims nothing under 50 m'
);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');

-- Fixture builder (as in pause_joins.test.sql) ----------------------------------------------------------------------
create temporary table pts (
  act text, i integer, seg integer default 0, lng double precision, lat double precision, ts_ms bigint, acc real
);

create function pg_temp.start(p_act text, p_acc real default 5)
returns void
language sql
as $$
  insert into pts (act, i, lng, lat, ts_ms, acc) values (p_act, 0, 74.3, 31.6, 1764500000000, p_acc);
$$;

-- n more fixes heading `az_deg`, one a second, step_m apart.
create function pg_temp.leg(p_act text, p_az_deg double precision, p_n integer, p_step_m double precision default 1.4)
returns void
language sql
as $$
  insert into pts (act, i, seg, lng, lat, ts_ms, acc)
  select p_act, l.i + g, l.seg,
         extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         l.ts_ms + g * 1000::bigint, l.acc
    from (select * from pts where act = p_act order by i desc limit 1) l,
         generate_series(1, p_n) g,
         extensions.st_project(
           extensions.st_point(l.lng, l.lat, 4326)::extensions.geography, g * p_step_m, radians(p_az_deg)
         ) p;
$$;

-- n fixes standing at the last fix, one a second, each up to `r_m` from it in a spread of directions (GPS jitter).
create function pg_temp.stand(p_act text, p_n integer, p_r_m double precision)
returns void
language sql
as $$
  insert into pts (act, i, seg, lng, lat, ts_ms, acc)
  select p_act, l.i + g, l.seg,
         extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         l.ts_ms + g * 1000::bigint, l.acc
    from (select * from pts where act = p_act order by i desc limit 1) l,
         generate_series(1, p_n) g,
         extensions.st_project(
           extensions.st_point(l.lng, l.lat, 4326)::extensions.geography,
           p_r_m * ((g * 7) % 10 + 1) / 10.0, radians(g * 137.5)
         ) p;
$$;

-- A pause: the next fix comes `gap_s` later at the same place, in a new segment.
create function pg_temp.pause(p_act text, p_gap_s integer)
returns void
language sql
as $$
  insert into pts (act, i, seg, lng, lat, ts_ms, acc)
  select p_act, l.i + 1, l.seg + 1, l.lng, l.lat, l.ts_ms + p_gap_s * 1000::bigint, l.acc
    from (select * from pts where act = p_act order by i desc limit 1) l;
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
create function pg_temp.pieces(p_name text)
returns bigint
language sql
as $$ select count(*) from private.clean_trail(pg_temp.id(p_name)) $$;
create function pg_temp.length_m(p_name text)
returns double precision
language sql
as $$
  select coalesce(sum(extensions.st_length(t.geom::extensions.geography)), 0)
    from private.clean_trail(pg_temp.id(p_name)) t
$$;

-- Fixtures ---------------------------------------------------------------------------------------------------------
-- The owner's report: 1:41 standing still, jitter of a couple of metres around one spot.
select pg_temp.start('still'), pg_temp.stand('still', 100, 2.4);
insert into acts select 'still', pg_temp.store('still');
-- The same with a phone (or emulator) reporting 1 m accuracy: the floor radius still drops it.
select pg_temp.start('still_precise', 1), pg_temp.stand('still_precise', 100, 2.4);
insert into acts select 'still_precise', pg_temp.store('still_precise');
-- A 40 m walk: real movement, but under the minimum.
select pg_temp.start('short'), pg_temp.leg('short', 90, 29);
insert into acts select 'short', pg_temp.store('short');
-- A 70 m walk: over the minimum.
select pg_temp.start('walk70'), pg_temp.leg('walk70', 90, 50);
insert into acts select 'walk70', pg_temp.store('walk70');
-- 100 m, two minutes waiting at a crossing (jitter), 100 m on.
select pg_temp.start('crossing'), pg_temp.leg('crossing', 90, 71), pg_temp.stand('crossing', 120, 2.4),
       pg_temp.leg('crossing', 90, 71);
insert into acts select 'crossing', pg_temp.store('crossing');
-- 100 m, a five-minute pause with jitter before and after it, 100 m on: still one piece (step 40).
select pg_temp.start('paused'), pg_temp.leg('paused', 90, 71), pg_temp.stand('paused', 20, 2.4),
       pg_temp.pause('paused', 300), pg_temp.stand('paused', 20, 2.4), pg_temp.leg('paused', 90, 71);
insert into acts select 'paused', pg_temp.store('paused');

-- Standing still ---------------------------------------------------------------------------------------------------
select is(pg_temp.pieces('still'), 0::bigint, 'standing still leaves no trail');
select is(private.trail_corridor(pg_temp.id('still')), null, 'standing still covers nothing');
select is(pg_temp.pieces('still_precise'), 0::bigint, 'jitter under the floor radius is dropped at 1 m accuracy');
select is(
  (select row(r.captured, r.kept, r.taken) from private.capture_activity(pg_temp.id('still')) r),
  row(0, 0, 0),
  'standing still captures no cell'
);
select is(private.inbox_reason('done', '{}', false, 0, 0), 'too_short'::public.inbox_reason,
          'covering nothing is "too short" in the inbox');

-- Minimum distance -------------------------------------------------------------------------------------------------
select is(pg_temp.pieces('short'), 0::bigint, 'a 40 m walk is under the minimum distance');
select is(private.trail_corridor(pg_temp.id('short')), null, 'a 40 m walk covers nothing');
select is(pg_temp.pieces('walk70'), 1::bigint, 'a 70 m walk keeps its trail');
select cmp_ok(
  (select r.captured from private.capture_activity(pg_temp.id('walk70')) r), '>', 0, 'a 70 m walk captures cells'
);

-- Jitter inside a walk ---------------------------------------------------------------------------------------------
select cmp_ok(pg_temp.length_m('crossing'), '<', 205::double precision,
              'waiting at a crossing adds no length (raw jitter would add hundreds of metres)');
select is(pg_temp.pieces('crossing'), 1::bigint, 'waiting at a crossing stays one piece');
select is(pg_temp.pieces('paused'), 1::bigint, 'a pause resumed in place still joins with jitter around it');

select * from finish();
rollback;
