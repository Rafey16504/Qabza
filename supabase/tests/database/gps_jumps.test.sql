-- Phase A review: one GPS fix that jumps the line forward (a too-fast step in) no longer splits the trail when the
-- fix after it is a plausible step from the fix before it (private.clean_trail drops it); two jumps in a row still do.
begin;
select plan(6);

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
-- One fix 15 m ahead after 1 s (15 m/s, over the on-foot 12.5 m/s since step 47), the walk goes on from there: 16.4 m
-- in 2 s from the fix before is plausible, so only the jumped fix goes.
select pg_temp.broken_square('hop', $$select pg_temp.resume('hop', 1, 15, false)$$, 11);
insert into acts select 'hop', pg_temp.store('hop');
-- Two such fixes in a row, 20 m each: neither is a plausible step from the fix before the other.
select pg_temp.broken_square('two_hops', $$
  select pg_temp.resume('two_hops', 1, 20, false), pg_temp.resume('two_hops', 1, 20, false)
$$, 29);
insert into acts select 'two_hops', pg_temp.store('two_hops');
-- The same square as a run with one 20 m jump in 1 s (over 12.5 m/s): 21.4 m in 2 s from the fix before is fine.
select pg_temp.broken_square('run_hop', $$select pg_temp.resume('run_hop', 1, 20, false)$$, 14);
insert into acts select 'run_hop', pg_temp.store('run_hop');
update public.activities set type = 'run' where id = pg_temp.id('run_hop');

select is(pg_temp.pieces('hop'), 1::bigint, 'one jumped fix is dropped and the trail stays one piece');
select cmp_ok(abs(pg_temp.loop_m2('hop') - 198.8 ^ 2) / 198.8 ^ 2, '<', 0.05::double precision,
              'the loop with one jumped fix encloses the whole square');
select is(pg_temp.pieces('two_hops'), 2::bigint, 'two jumped fixes in a row still split the trail');
select is(pg_temp.loop_m2('two_hops'), 0::double precision, 'the loop with two jumps in a row encloses nothing');
select is(pg_temp.pieces('run_hop'), 1::bigint, 'a run keeps one piece across one jumped fix');
select cmp_ok(pg_temp.loop_m2('run_hop'), '>', (0.9 * 198.8 ^ 2)::double precision,
              'the run loop with one jumped fix encloses');

select * from finish();
rollback;
