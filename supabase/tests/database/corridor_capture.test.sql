-- Corridor capture (private.capture_activity on straight routes, no loops) on synthetic fixtures around Lahore.
begin;
select plan(27);

-- Shape and privileges -----------------------------------------------------------------------------------------
select ok(
  (select relrowsecurity from pg_class where oid = 'public.cells'::regclass)
    and (select relrowsecurity from pg_class where oid = 'private.activity_captures'::regclass)
    and (select relrowsecurity from pg_class where oid = 'private.capture_config'::regclass),
  'RLS is enabled on cells, activity_captures and capture_config'
);
select ok(
  not has_table_privilege('anon', 'public.cells', 'select')
    and has_table_privilege('authenticated', 'public.cells', 'select')
    and not has_table_privilege('authenticated', 'public.cells', 'insert')
    and not has_table_privilege('authenticated', 'public.cells', 'update')
    and not has_table_privilege('authenticated', 'public.cells', 'delete'),
  'clients can only read cells'
);
select ok(
  not has_table_privilege('authenticated', 'private.activity_captures', 'select')
    and not has_table_privilege('authenticated', 'private.capture_config', 'select'),
  'capture bookkeeping and config are not readable by clients'
);
select ok(
  not has_function_privilege('authenticated', 'private.capture_activity(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.clean_trail(uuid)', 'execute')
    and not has_function_privilege('anon', 'private.capture_activity(uuid)', 'execute'),
  'clients cannot run capture'
);
select is(
  (select array_agg(corridor_half_width_m || '/' || max_gap_s order by activity_type) from private.capture_config),
  array['5.5/15', '5.5/15', '5.5/15', '5.5/15'],
  'every activity type has a 5.5 m half width (step 54) and a 15 s gap limit'
);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.test');

-- Fixture builder ----------------------------------------------------------------------------------------------
-- pts holds the fixes of each fixture trail; store() turns one fixture into a public.activities row.
create temporary table pts (
  act text, i integer, seg integer default 0, lng double precision, lat double precision, ts_ms bigint, acc real
);

-- n fixes from (lat, lng) heading `az_deg`, one every dt_s seconds, step_m apart.
create function pg_temp.track(
  p_act text, p_lat double precision, p_lng double precision, p_az_deg double precision,
  p_n integer, p_step_m double precision, p_dt_s double precision default 1
)
returns void
language sql
as $$
  insert into pts (act, i, lng, lat, ts_ms, acc)
  select p_act, g,
         extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
         1764500000000 + (g * p_dt_s * 1000)::bigint, 5
    from generate_series(0, p_n - 1) g,
         extensions.st_project(
           extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, g * p_step_m, radians(p_az_deg)
         ) p;
$$;

-- Moves fix i of a fixture `dist_m` towards `az_deg` (drift, teleports).
create function pg_temp.shift(p_act text, p_i integer, p_dist_m double precision, p_az_deg double precision)
returns void
language sql
as $$
  update pts
     set lng = extensions.st_x(q::extensions.geometry), lat = extensions.st_y(q::extensions.geometry)
    from extensions.st_project(
           (select extensions.st_point(lng, lat, 4326)::extensions.geography from pts where act = p_act and i = p_i),
           p_dist_m, radians(p_az_deg)) q
   where act = p_act and i = p_i;
$$;

create function pg_temp.store(p_act text, p_owner uuid, p_type public.activity_type default 'walk')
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
  select p_owner, gen_random_uuid(), p_type,
         to_timestamp((select min(ts_ms) from pts where act = p_act) / 1000.0),
         to_timestamp((select max(ts_ms) from pts where act = p_act) / 1000.0),
         trail.g::extensions.geography,
         (select array_agg(acc order by seg, i) from pts where act = p_act),
         (select count(*) from pts where act = p_act),
         extensions.st_length(trail.g::extensions.geography)
    from trail
  returning id;
$$;

-- Whether the cell holding a fixture fix was covered by an activity.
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

-- Straight line: 360 fixes east at 1.4 m/s (≈ 503 m) --------------------------------------------------------------
select pg_temp.track('line', 31.5, 74.3, 90, 360, 1.4);
insert into acts select 'line', pg_temp.store('line', '11111111-1111-4111-8111-111111111111');
insert into results select 'line', * from private.capture_activity((select id from acts where name = 'line'));

select cmp_ok(
  abs(extensions.st_area(private.trail_corridor((select id from acts where name = 'line'))::extensions.geography)
      - (extensions.st_length(a.trail) * 11 + pi() * 5.5 ^ 2))
    / (extensions.st_length(a.trail) * 11)::double precision,
  '<', 0.01::double precision,
  'straight-line corridor area ≈ length × 11 m (+ round ends)'
) from public.activities a where a.id = (select id from acts where name = 'line');
select ok(
  r.captured * 100.0 between extensions.st_length(a.trail) * 10 and extensions.st_length(a.trail) * 20 + 400,
  'an east-west line (along a grid row) claims one or two whole rows of cells: never a broken line'
) from results r, public.activities a where r.name = 'line' and a.id = (select id from acts where name = 'line');
select is(
  (select (kept, taken, too_late) from results where name = 'line'),
  row(0, 0, 0),
  'an empty map: nothing kept or contested'
);
select is(
  (select count(*)::integer from public.cells where owner_id = '11111111-1111-4111-8111-111111111111'),
  (select captured from results where name = 'line'),
  'every captured cell is now owned by the player'
);

-- Idempotency: re-running the same activity changes nothing.
create temporary table snapshot as select * from public.cells;
select is(
  (select row(r.*)::text from private.capture_activity((select id from acts where name = 'line')) r),
  (select row(captured, kept, taken, too_late)::text from results where name = 'line'),
  're-running an activity returns the same outcome'
);
select is(
  (select count(*)::integer from (
    (select * from public.cells except select * from snapshot)
    union all
    (select * from snapshot except select * from public.cells)
  ) d),
  0,
  're-running an activity leaves cells unchanged'
);

-- The same player walking it again an hour later keeps the cells; the newer walk becomes their claim.
select pg_temp.track('again', 31.5, 74.3, 90, 360, 1.4);
insert into acts select 'again', pg_temp.store('again', '11111111-1111-4111-8111-111111111111');
update public.activities set ended_at = ended_at + interval '1 hour' where id = (select id from acts where name = 'again');
select is(
  (select row(r.*)::text from private.capture_activity((select id from acts where name = 'again')) r),
  (select row(0, captured, 0, 0)::text from results where name = 'line'),
  'walking your own territory again keeps every cell'
);
select is(
  (select count(*)::integer from public.cells where activity_id = (select id from acts where name = 'again')),
  (select captured from results where name = 'line'),
  'kept cells now carry the newer visit as their claim'
);

-- Another player on the same line later still takes it (contest rules: contest_rules.test.sql).
select pg_temp.track('carol', 31.5, 74.3, 90, 360, 1.4);
insert into acts select 'carol', pg_temp.store('carol', '33333333-3333-4333-8333-333333333333');
update public.activities set ended_at = ended_at + interval '2 hours' where id = (select id from acts where name = 'carol');
select is(
  (select row(r.*)::text from private.capture_activity((select id from acts where name = 'carol')) r),
  (select row(0, 0, captured, 0)::text from results where name = 'line'),
  'another player''s more recent walk takes the cells'
);
select is(
  (select count(*)::integer from public.cells where owner_id = '33333333-3333-4333-8333-333333333333'),
  (select captured from results where name = 'line'),
  'taken cells change owner'
);

-- Drift: 8 fixes in the middle wander 50 m north with poor accuracy -----------------------------------------------
select pg_temp.track('drift', 31.51, 74.3, 90, 360, 1.4);
select pg_temp.shift('drift', i, 50, 0) from generate_series(150, 157) i;
update pts set acc = 45 where act = 'drift' and i between 150 and 157;
insert into acts select 'drift', pg_temp.store('drift', '22222222-2222-4222-8222-222222222222');
insert into results select 'drift', * from private.capture_activity((select id from acts where name = 'drift'));
select ok(
  not pg_temp.covers((select id from acts where name = 'drift'), 'drift', 153),
  'inaccurate drift fixes are dropped and earn nothing'
);
select cmp_ok(
  abs((select captured from results where name = 'drift') - (select captured from results where name = 'line'))::numeric,
  '<=', 4::numeric,
  'the walk across the drift stays one corridor (8 s < max gap)'
);

-- Teleport: one accurate fix 400 m off the line --------------------------------------------------------------------
select pg_temp.track('teleport', 31.52, 74.3, 90, 360, 1.4);
select pg_temp.shift('teleport', 200, 400, 0);
insert into acts select 'teleport', pg_temp.store('teleport', '22222222-2222-4222-8222-222222222222');
insert into results select 'teleport', * from private.capture_activity((select id from acts where name = 'teleport'));
select ok(
  not pg_temp.covers((select id from acts where name = 'teleport'), 'teleport', 200),
  'a teleported fix is rejected'
);
select cmp_ok(
  abs((select captured from results where name = 'teleport') - (select captured from results where name = 'line'))::numeric,
  '<=', 4::numeric,
  'the rest of the trail still earns its corridor'
);

-- Vehicle: 15 m/s on a walk ------------------------------------------------------------------------------------------
select pg_temp.track('car', 31.53, 74.3, 90, 60, 15);
insert into acts select 'car', pg_temp.store('car', '22222222-2222-4222-8222-222222222222');
select is(
  (select row(r.*)::text from private.capture_activity((select id from acts where name = 'car')) r),
  row(0, 0, 0, 0)::text,
  'a walk at vehicle speed captures nothing'
);

-- Lost signal: 30 s without fixes is not bridged --------------------------------------------------------------------
select pg_temp.track('gap', 31.54, 74.3, 90, 200, 1.4);
delete from pts where act = 'gap' and i between 80 and 109;
insert into acts select 'gap', pg_temp.store('gap', '22222222-2222-4222-8222-222222222222');
select private.capture_activity((select id from acts where name = 'gap'));
-- Fix 95 was never sent; its position is half-way across the gap, 21 m from both ends.
select pg_temp.track('gap-mid', 31.54, 74.3, 90, 200, 1.4);
select ok(
  not exists (
    select 1 from private.activity_captures ac, pts p
     where ac.activity_id = (select id from acts where name = 'gap') and p.act = 'gap-mid' and p.i = 95
       and extensions.st_intersects(private.cell_geom(ac.cx, ac.cy), extensions.st_point(p.lng, p.lat, 4326))
  ),
  'a gap longer than 15 s earns nothing between its ends'
);

-- Pause segments are never joined.
select pg_temp.track('paused', 31.55, 74.3, 90, 200, 1.4);
-- Resumed 43 m further on after 10 s: plausible speed and within the gap limit, so only the segment splits it.
update pts set seg = 1, ts_ms = ts_ms - 21000 where act = 'paused' and i >= 110;
delete from pts where act = 'paused' and i between 80 and 109;
insert into acts select 'paused', pg_temp.store('paused', '22222222-2222-4222-8222-222222222222');
select private.capture_activity((select id from acts where name = 'paused'));
select pg_temp.track('paused-mid', 31.55, 74.3, 90, 200, 1.4);
select ok(
  not exists (
    select 1 from private.activity_captures ac, pts p
     where ac.activity_id = (select id from acts where name = 'paused') and p.act = 'paused-mid' and p.i = 95
       and extensions.st_intersects(private.cell_geom(ac.cx, ac.cy), extensions.st_point(p.lng, p.lat, 4326))
  ),
  'a pause is never bridged'
);

-- Two players on opposite sides of a 25 m building -------------------------------------------------------------------
select pg_temp.track('south', 31.56, 74.3, 90, 200, 1.4);
insert into pts (act, i, lng, lat, ts_ms, acc)
select 'north', i, extensions.st_x(q::extensions.geometry), extensions.st_y(q::extensions.geometry), ts_ms, acc
  from pts, extensions.st_project(extensions.st_point(lng, lat, 4326)::extensions.geography, 25, 0) q
 where act = 'south';
insert into acts select 'south', pg_temp.store('south', '11111111-1111-4111-8111-111111111111');
insert into acts select 'north', pg_temp.store('north', '22222222-2222-4222-8222-222222222222');
select private.capture_activity((select id from acts where name = 'south'));
insert into results select 'north', * from private.capture_activity((select id from acts where name = 'north'));
select is(
  (select taken + too_late from results where name = 'north'),
  0,
  'opposite sides of a building: the second player contests nothing'
);
select is(
  (select count(*)::integer
     from private.activity_captures s
     join private.activity_captures n using (cx, cy)
    where s.activity_id = (select id from acts where name = 'south')
      and n.activity_id = (select id from acts where name = 'north')),
  0,
  'opposite sides of a building: the corridors share no cell'
);

-- RLS: players read only their own cells ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select ok(
  (select count(*) > 0 and bool_and(owner_id = '22222222-2222-4222-8222-222222222222') from public.cells),
  'a player reads only their own cells'
);
select throws_ok(
  $$ select private.capture_activity(gen_random_uuid()) $$,
  '42501', null,
  'a player cannot run capture'
);
reset role;

-- Account deletion releases the player's cells ---------------------------------------------------------------------
delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
select is(
  (select count(*)::integer from public.cells where owner_id = '11111111-1111-4111-8111-111111111111'),
  0,
  'deleting an account removes its cells'
);

select * from finish();
rollback;
