-- Capture worker (queue, claim order, deferral, retries, results) on synthetic tracks around Lahore.
-- pg_cron workers can't see this test's uncommitted rows, so the functions are driven by hand here.
begin;
select plan(33);

-- Shape and privileges -----------------------------------------------------------------------------------------
select ok(
  (select relrowsecurity from pg_class where oid = 'public.capture_results'::regclass)
    and (select relrowsecurity from pg_class where oid = 'private.capture_jobs'::regclass),
  'capture_results and capture_jobs have RLS on'
);
select ok(
  has_table_privilege('authenticated', 'public.capture_results', 'select')
    and not has_table_privilege('authenticated', 'public.capture_results', 'insert')
    and not has_table_privilege('authenticated', 'public.capture_results', 'update')
    and not has_table_privilege('authenticated', 'public.capture_results', 'delete')
    and not has_table_privilege('anon', 'public.capture_results', 'select'),
  'players can only read capture results; anon gets nothing'
);
select ok(
  not has_function_privilege('authenticated', 'private.claim_capture_job(uuid[])', 'execute')
    and not has_function_privilege('authenticated', 'private.process_capture_job(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.fail_capture_job(uuid, text)', 'execute')
    and not has_function_privilege('authenticated', 'private.requeue_capture(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.run_capture_worker()', 'execute')
    and not has_function_privilege('anon', 'private.process_capture_job(uuid)', 'execute'),
  'clients cannot run the worker'
);
select is(
  (select array_agg(jobname || ' ' || schedule || ' ' || command order by jobname) from cron.job
    where jobname like 'capture-worker-%'),
  array[
    'capture-worker-1 10 seconds call private.run_capture_worker()',
    'capture-worker-2 10 seconds call private.run_capture_worker()'
  ],
  'two pg_cron workers run the capture worker every 10 seconds'
);
select ok(
  exists (select 1 from pg_publication_tables
           where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'capture_results'),
  'capture results are published to Realtime'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
-- Committed jobs from elsewhere would be claimed first; this transaction's view starts empty.
delete from private.capture_jobs;

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

create temporary table acts (name text primary key, id uuid);
grant select on acts to authenticated;

-- n fixes from (lat, lng) heading `az_deg`, one a second from t0_ms, 1.4 m apart, stored as an activity.
create function pg_temp.store(
  p_name text, p_owner uuid, p_lat double precision, p_lng double precision, p_az_deg double precision,
  p_n integer, p_t0_ms bigint
)
returns uuid
language sql
as $$
  with pts as (
    select g, extensions.st_project(
                extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, g * 1.4, radians(p_az_deg)
              )::extensions.geometry p
      from generate_series(0, p_n - 1) g
  ), trail as (
    select extensions.st_setsrid(extensions.st_multi(extensions.st_makeline(
             extensions.st_makepointm(extensions.st_x(p), extensions.st_y(p), p_t0_ms + g * 1000) order by g
           )), 4326) t
      from pts
  ), ins as (
    insert into public.activities
      (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
    select p_owner, gen_random_uuid(), 'walk', to_timestamp(p_t0_ms / 1000.0),
           to_timestamp((p_t0_ms + (p_n - 1) * 1000) / 1000.0), trail.t::extensions.geography,
           array_fill(5::real, array[p_n]), p_n, extensions.st_length(trail.t::extensions.geography)
      from trail
    returning id
  )
  insert into acts select p_name, ins.id from ins returning id;
$$;

create function pg_temp.id(p_name text) returns uuid language sql as $$ select id from acts where name = p_name $$;
create function pg_temp.job(p_name text)
returns private.capture_jobs
language sql
as $$ select * from private.capture_jobs where activity_id = pg_temp.id(p_name) $$;
create function pg_temp.status(p_name text)
returns text
language sql
as $$ select status::text from public.activities where id = pg_temp.id(p_name) $$;
create function pg_temp.result(p_name text)
returns text
language sql
as $$
  select row(status, covered_m2, new_m2, taken_m2, too_late_m2, loop_area_m2)::text
    from public.capture_results where activity_id = pg_temp.id(p_name)
$$;

-- alice walks 200 m east; bob walks the same street an hour later; alice also walks 5 km away in between.
select pg_temp.store('a', '11111111-1111-4111-8111-111111111111', 31.7, 74.3, 90, 143, 1764500000000);
select pg_temp.store('far', '11111111-1111-4111-8111-111111111111', 31.75, 74.3, 90, 143, 1764502000000);
select pg_temp.store('b', '22222222-2222-4222-8222-222222222222', 31.7, 74.3, 90, 143, 1764503600000);

select is(
  (select array_agg(j.activity_id order by j.ended_at) from private.capture_jobs j join acts on acts.id = j.activity_id),
  array[pg_temp.id('a'), pg_temp.id('far'), pg_temp.id('b')],
  'every uploaded activity is queued with its ended_at'
);

-- Claim order and deferral -------------------------------------------------------------------------------------
select is(private.claim_capture_job(), pg_temp.id('a'), 'the earliest-ended activity is claimed first');
select is(
  (pg_temp.status('a'), (pg_temp.job('a')).attempts), ('processing'::text, 1),
  'a claimed job is processing, with one attempt'
);
select is(
  private.claim_capture_job(), pg_temp.id('far'),
  'a leased job is not claimed again; the next one in ended_at order is'
);
select is(
  private.claim_capture_job(array[pg_temp.id('far')]), pg_temp.id('b'), 'jobs this run deferred are skipped'
);
select is(
  private.process_capture_job(pg_temp.id('b')), 'deferred',
  'an activity waits while an earlier one near it is still queued'
);
select is(
  (pg_temp.status('b'), (pg_temp.job('b')).attempts, (pg_temp.job('b')).lease_until), ('pending'::text, 0, null::timestamptz),
  'a deferred job gives its attempt back and is claimable again'
);
select is(private.process_capture_job(pg_temp.id('far')), 'done', 'an activity with nothing earlier nearby is captured');

-- Capture and results ------------------------------------------------------------------------------------------
select is(private.process_capture_job(pg_temp.id('a')), 'done', 'the earlier activity is captured');
select ok(
  pg_temp.status('a') = 'done' and pg_temp.job('a') is null,
  'a captured activity is done and leaves the queue'
);
select ok(
  (select covered_m2 > 0 and new_m2 = covered_m2 and taken_m2 = 0 and too_late_m2 = 0 and loop_area_m2 = 0
     from public.capture_results where activity_id = pg_temp.id('a')),
  'the first activity on a street takes all of it'
);
select is(
  (select covered_m2 from public.capture_results where activity_id = pg_temp.id('a')),
  (select count(*) * 100.0 from private.activity_captures where activity_id = pg_temp.id('a'))::double precision,
  'covered area is whole 10 m cells'
);
select is(private.process_capture_job(pg_temp.id('b')), 'done', 'the later activity runs once the earlier is done');
select ok(
  (select taken_m2 > 0 and too_late_m2 = 0 and new_m2 < covered_m2
     from public.capture_results where activity_id = pg_temp.id('b')),
  'the later activity on the same street takes it from the earlier owner'
);
select is(private.process_capture_job(pg_temp.id('b')), 'gone', 'a job someone already finished is skipped');

-- Re-processing gives the same result.
-- Ownership of the cells these activities cover (scoped: workers may commit other cells meanwhile).
create function pg_temp.cells()
returns text
language sql
as $$
  select string_agg(c.cx || ',' || c.cy || ',' || c.owner_id || ',' || coalesce(c.activity_id::text, ''), ';'
                    order by c.cx, c.cy)
    from public.cells c
   where exists (select 1 from private.activity_captures ac
                  where ac.cx = c.cx and ac.cy = c.cy and ac.activity_id in (select id from acts));
$$;
create temporary table before as
  select (select pg_temp.result('a')) a, (select pg_temp.result('b')) b,
         pg_temp.cells() cells;
select private.requeue_capture(pg_temp.id('a'));
select private.requeue_capture(pg_temp.id('b'));
select is(
  (pg_temp.status('a'), (pg_temp.job('a')).attempts), ('pending'::text, 0), 'a requeued activity is pending again'
);
select is(private.process_capture_job(pg_temp.id('b')), 'deferred', 'requeued jobs still run in ended_at order');
select private.process_capture_job(pg_temp.id('a'));
select private.process_capture_job(pg_temp.id('b'));
select is(
  (pg_temp.result('a'), pg_temp.result('b')), (select (a, b) from before),
  're-processing gives the same results'
);
select is(
  pg_temp.cells(),
  (select cells from before),
  're-processing leaves cell ownership unchanged'
);

-- Retries ------------------------------------------------------------------------------------------------------
select private.requeue_capture(pg_temp.id('far'));
update private.capture_jobs set attempts = 1 where activity_id = pg_temp.id('far');
select is(private.fail_capture_job(pg_temp.id('far'), '57014'), 'retry', 'a failed attempt is retried');
select ok(
  (select run_after > now() and lease_until is null and last_error_code = '57014' from pg_temp.job('far'))
    and pg_temp.status('far') = 'pending',
  'a retry waits (backoff) and keeps the error code'
);
update private.capture_jobs set attempts = 5 where activity_id = pg_temp.id('far');
select is(private.fail_capture_job(pg_temp.id('far'), '57014'), 'failed', 'the job gives up after max_attempts');
select ok(
  pg_temp.status('far') = 'failed' and pg_temp.job('far') is null
    and pg_temp.result('far') = '(failed,0,0,0,0,0)',
  'a failed activity leaves the queue and its owner sees "failed"'
);
select private.requeue_capture(pg_temp.id('far'));
update private.capture_jobs set attempts = 6 where activity_id = pg_temp.id('far');
select is(
  private.process_capture_job(pg_temp.id('far')), 'failed',
  'a job whose worker died on its last attempt is failed, not run again'
);

-- Region locks -------------------------------------------------------------------------------------------------
select ok(private.try_lock_capture_regions(pg_temp.id('a')), 'an activity can lock its regions');
select cmp_ok(
  (select count(*) from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()), '>=', 2::bigint,
  'locks are held until the transaction ends (global shared + region)'
);
select throws_ok(
  $$ select private.try_lock_capture_regions('00000000-0000-4000-8000-000000000000') $$,
  'P0002', null, 'locking an unknown activity fails'
);

-- Owners only --------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is(
  (select array_agg(activity_id) from public.capture_results),
  array[pg_temp.id('b')],
  'a player sees only their own capture results'
);
reset role;

select * from finish();
rollback;
