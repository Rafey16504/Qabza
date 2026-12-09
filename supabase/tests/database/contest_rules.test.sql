-- Contest rules (game-design.md §3): most recent claim wins, no decay. One block per row of the §3 table, plus late
-- uploads, ties, re-runs and loops. Each scenario walks its own street (a different latitude) around Lahore.
begin;
select plan(26);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  not has_function_privilege('authenticated', 'private.claim_unclaimed_cells(uuid, integer[], integer[])', 'execute')
    and not has_function_privilege('authenticated', 'private.keep_own_cells(uuid, integer[], integer[])', 'execute')
    and not has_function_privilege('authenticated', 'private.contest_cells(uuid, integer[], integer[])', 'execute')
    and not has_function_privilege('anon', 'private.contest_cells(uuid, integer[], integer[])', 'execute'),
  'clients cannot run the contest rules'
);

-- Claim order --------------------------------------------------------------------------------------------------
select ok(
  private.claim_is_newer('2026-12-01 10:00+00', gen_random_uuid(), '2026-12-01 09:00+00', gen_random_uuid()),
  'a later activity is the newer claim'
);
select ok(
  not private.claim_is_newer('2026-12-01 09:00+00', gen_random_uuid(), '2026-12-01 10:00+00', gen_random_uuid()),
  'an earlier activity is not'
);
select ok(
  private.claim_is_newer('2026-12-01 10:00+00', '00000000-0000-4000-8000-000000000001', '2026-12-01 10:00+00', null),
  'on a tie, a claim whose activity was deleted loses'
);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.test');

-- Fixtures -----------------------------------------------------------------------------------------------------
create temporary table acts (name text primary key, id uuid);
create temporary table results (name text primary key, captured integer, kept integer, taken integer, too_late integer);

-- A point `north_m` / `east_m` from (lat, lng).
create function pg_temp.at(p_lat double precision, p_lng double precision, p_north_m double precision, p_east_m double precision)
returns extensions.geography
language sql
as $$
  select extensions.st_project(
           extensions.st_project(extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_north_m, 0),
           p_east_m, radians(90));
$$;

-- Stores an activity walking `legs` (azimuths in degrees, `steps` fixes of 1.4 m each) from p_start, one fix a second,
-- ending `p_end_offset` after a fixed base time.
create function pg_temp.walk(
  p_name text, p_owner uuid, p_start extensions.geography, p_legs double precision[], p_steps integer,
  p_end_offset interval
)
returns uuid
language plpgsql
as $$
declare
  pos extensions.geography := p_start;
  pts extensions.geometry[] := array[]::extensions.geometry[];
  az double precision;
  n integer := 0;
  t_end timestamptz := to_timestamp(1764500000) + p_end_offset;
  t0_ms double precision;
  trail extensions.geometry;
  new_id uuid;
begin
  t0_ms := extract(epoch from t_end) * 1000 - (array_length(p_legs, 1) * p_steps) * 1000;
  pts := pts || extensions.st_makepointm(extensions.st_x(pos::extensions.geometry), extensions.st_y(pos::extensions.geometry), t0_ms);
  foreach az in array p_legs loop
    for i in 1 .. p_steps loop
      pos := extensions.st_project(pos, 1.4, radians(az));
      n := n + 1;
      pts := pts || extensions.st_makepointm(
        extensions.st_x(pos::extensions.geometry), extensions.st_y(pos::extensions.geometry), t0_ms + n * 1000);
    end loop;
  end loop;
  trail := extensions.st_setsrid(extensions.st_multi(extensions.st_makeline(pts)), 4326);
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  values (p_owner, gen_random_uuid(), 'walk', to_timestamp(t0_ms / 1000.0), t_end, trail::extensions.geography,
          array_fill(5::real, array[n + 1]), n + 1, extensions.st_length(trail::extensions.geography))
  returning id into new_id;
  insert into acts values (p_name, new_id);
  return new_id;
end;
$$;

create function pg_temp.id(p_name text) returns uuid language sql as $$ select id from acts where name = p_name $$;
create function pg_temp.capture(p_name text)
returns void
language sql
as $$
  insert into results select p_name, r.* from private.capture_activity(pg_temp.id(p_name)) r
  on conflict (name) do update
    set captured = excluded.captured, kept = excluded.kept, taken = excluded.taken, too_late = excluded.too_late;
$$;
create function pg_temp.result(p_name text)
returns text
language sql
as $$ select row(captured, kept, taken, too_late)::text from results where name = p_name $$;
-- How many of the cells an activity covered each player now owns, as 'alice,bob,carol'.
create function pg_temp.owners(p_name text)
returns text
language sql
as $$
  select concat_ws(',',
           count(*) filter (where c.owner_id = '11111111-1111-4111-8111-111111111111'),
           count(*) filter (where c.owner_id = '22222222-2222-4222-8222-222222222222'),
           count(*) filter (where c.owner_id = '33333333-3333-4333-8333-333333333333'))
    from private.activity_captures ac
    join public.cells c on c.cx = ac.cx and c.cy = ac.cy
   where ac.activity_id = pg_temp.id(p_name);
$$;
create function pg_temp.n(p_name text) returns integer language sql as $$
  select count(*)::integer from private.activity_captures where activity_id = pg_temp.id(p_name)
$$;

-- §3 rows on one street: unclaimed → captured, own → kept, another player's → taken -----------------------------
select pg_temp.walk('a1', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.40, 74.3, 0, 0), '{90}', 140, '0');
select pg_temp.walk('a2', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.40, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.walk('b1', '22222222-2222-4222-8222-222222222222', pg_temp.at(31.40, 74.3, 0, 0), '{90}', 140, '2 hours');

select pg_temp.capture('a1');
select is(pg_temp.result('a1'), format('(%s,0,0,0)', pg_temp.n('a1')), 'unclaimed area: the player captures all of it');

select pg_temp.capture('a2');
select is(pg_temp.result('a2'), format('(0,%s,0,0)', pg_temp.n('a1')), 'your own territory: you keep it');
select is(
  (select count(*)::integer from public.cells where activity_id = pg_temp.id('a2')), pg_temp.n('a1'),
  'keeping your territory makes the newer visit its claim'
);

create temporary table before_b1 as select * from public.cells;
select pg_temp.capture('b1');
select is(
  pg_temp.result('b1'), format('(0,0,%s,0)', pg_temp.n('a1')),
  'another player''s territory: the more recent activity takes it'
);
select is(pg_temp.owners('b1'), format('0,%s,0', pg_temp.n('b1')), 'taken cells now belong to the newer player');

-- Idempotency: re-running any activity gives the same outcome and the same cells.
create temporary table snap as select * from public.cells;
select pg_temp.capture('b1');
select is(pg_temp.result('b1'), format('(0,0,%s,0)', pg_temp.n('a1')), 're-running the taker gives the same outcome');
select pg_temp.capture('a2');
select is(
  pg_temp.result('a2'), format('(0,%s,0,0)', pg_temp.n('a1')),
  're-running an activity whose cells were taken since keeps its recorded outcome'
);
select pg_temp.capture('a1');
select is(
  pg_temp.result('a1'), format('(%s,0,0,0)', pg_temp.n('a1')), 're-running the first capture keeps its outcome too'
);
select is(
  (select count(*)::integer from (
    (select * from public.cells except select * from snap) union all (select * from snap except select * from public.cells)
  ) d),
  0,
  're-running activities never changes ownership'
);

-- §3 "both overlap": the order activities are processed in doesn't matter -------------------------------------
-- 31.41: carol (3 h) is processed before alice (1 h), as when alice uploads late. 31.42: the usual order.
select pg_temp.walk('late-c', '33333333-3333-4333-8333-333333333333', pg_temp.at(31.41, 74.3, 0, 0), '{90}', 140, '3 hours');
select pg_temp.walk('late-a', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.41, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.walk('ord-a', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.42, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.walk('ord-c', '33333333-3333-4333-8333-333333333333', pg_temp.at(31.42, 74.3, 0, 0), '{90}', 140, '3 hours');
select pg_temp.capture('late-c');
select pg_temp.capture('late-a');
select pg_temp.capture('ord-a');
select pg_temp.capture('ord-c');
select is(
  pg_temp.result('late-a'), format('(0,0,0,%s)', pg_temp.n('late-a')),
  'a late upload is too late where another player''s claim is newer'
);
select is(pg_temp.owners('late-a'), format('0,0,%s', pg_temp.n('late-c')), 'a late upload leaves newer claims alone');
select is(
  pg_temp.owners('late-c') || ' / ' || pg_temp.owners('ord-c'),
  format('0,0,%s / 0,0,%s', pg_temp.n('late-c'), pg_temp.n('ord-c')),
  'the most recent activity owns the street whichever was processed first'
);
select is(pg_temp.result('ord-c'), format('(0,0,%s,0)', pg_temp.n('ord-c')), 'processed in order, it takes the street');

-- Your newer visit protects your cells from an older rival activity uploaded late ------------------------------
select pg_temp.walk('def-a1', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.43, 74.3, 0, 0), '{90}', 140, '0');
select pg_temp.walk('def-a2', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.43, 74.3, 0, 0), '{90}', 140, '2 hours');
select pg_temp.walk('def-b', '22222222-2222-4222-8222-222222222222', pg_temp.at(31.43, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.walk('def-a0', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.43, 74.3, 0, 0), '{90}', 140, '30 minutes');
select pg_temp.capture('def-a1');
select pg_temp.capture('def-a2');
select pg_temp.capture('def-b');
select is(
  pg_temp.result('def-b'), format('(0,0,0,%s)', pg_temp.n('def-b')),
  'an older rival activity can''t take cells their owner has visited since'
);
select pg_temp.capture('def-a0');
select is(
  (pg_temp.result('def-a0'), (select count(*)::integer from public.cells where activity_id = pg_temp.id('def-a2'))),
  (format('(0,%s,0,0)', pg_temp.n('def-a0')), pg_temp.n('def-a2')),
  'your own older activity uploaded late keeps the cells without replacing the newer claim'
);

-- Ties on ended_at go to the larger activity id, in either order ----------------------------------------------
select pg_temp.walk('tie-a', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.44, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.walk('tie-b', '22222222-2222-4222-8222-222222222222', pg_temp.at(31.44, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.walk('tie2-b', '22222222-2222-4222-8222-222222222222', pg_temp.at(31.45, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.walk('tie2-a', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.45, 74.3, 0, 0), '{90}', 140, '1 hour');
select pg_temp.capture('tie-a');
select pg_temp.capture('tie-b');
select pg_temp.capture('tie2-b');
select pg_temp.capture('tie2-a');
select is(
  (select owner_id from public.cells c join private.activity_captures ac using (cx, cy)
    where ac.activity_id = pg_temp.id('tie-a') limit 1),
  (select owner_id from public.activities where id = greatest(pg_temp.id('tie-a'), pg_temp.id('tie-b'))),
  'a tie on ended_at goes to the larger activity id'
);
select is(
  (select owner_id from public.cells c join private.activity_captures ac using (cx, cy)
    where ac.activity_id = pg_temp.id('tie2-a') limit 1),
  (select owner_id from public.activities where id = greatest(pg_temp.id('tie2-a'), pg_temp.id('tie2-b'))),
  'the tie-break doesn''t depend on processing order'
);

-- Crossing streets: only the crossing changes hands -------------------------------------------------------------
select pg_temp.walk('x-a', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.46, 74.3, 0, 0), '{90}', 140, '0');
select pg_temp.walk('x-b', '22222222-2222-4222-8222-222222222222', pg_temp.at(31.46, 74.3, -100, 98), '{0}', 140, '1 hour');
select pg_temp.capture('x-a');
select pg_temp.capture('x-b');
select ok(
  (select taken between 2 and 6 and captured = pg_temp.n('x-b') - taken and kept = 0 and too_late = 0
     from results where name = 'x-b'),
  'a crossing street takes only the ~11 × 11 m where the corridors overlap'
);
select is(
  pg_temp.owners('x-a'),
  format('%s,%s,0', pg_temp.n('x-a') - (select taken from results where name = 'x-b'), (select taken from results where name = 'x-b')),
  'the first player keeps the rest of their street'
);

-- Loops: a newer loop takes the rival cells it encloses ---------------------------------------------------------
-- alice walks 90 m inside what bob later loops: a 150 m square (107 steps a side).
select pg_temp.walk('in-a', '11111111-1111-4111-8111-111111111111', pg_temp.at(31.47, 74.3, 60, 30), '{90}', 64, '0');
select pg_temp.walk('loop-b', '22222222-2222-4222-8222-222222222222', pg_temp.at(31.47, 74.3, 0, 0), '{90,0,270,180}', 107, '1 hour');
select pg_temp.capture('in-a');
select pg_temp.capture('loop-b');
select is(
  (select taken from results where name = 'loop-b'), pg_temp.n('in-a'),
  'a newer loop takes every rival cell inside it'
);
select is(pg_temp.owners('in-a'), format('0,%s,0', pg_temp.n('in-a')), 'the enclosed territory changes owner');

-- No decay: ownership only changes through captures ------------------------------------------------------------
select is(
  (select count(*)::integer from cron.job
    where command not like '%run_capture_worker%' and command not like '%expire_raw_trails%'
      and command not like '%finalize_contests%'
      and command not like '%run_notifications%' and command not like '%expire_notifications%'
      and command not like '%prune_cron_history%'),
  0,
  'no scheduled job changes ownership (territory does not decay)'
);

select * from finish();
rollback;
