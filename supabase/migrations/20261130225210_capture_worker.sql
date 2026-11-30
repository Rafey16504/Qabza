-- Capture worker (step 10): every uploaded activity is captured asynchronously by pg_cron workers, in ended_at order,
-- and the result lands in public.capture_results, which the app hears about over Realtime.
--
-- Queue: a jobs table claimed with FOR UPDATE SKIP LOCKED rather than pgmq, because jobs must run in the activities'
-- ended_at order (capture outcomes depend on order) and pgmq only offers enqueue order.
--
-- Determinism: a job waits ("deferred") while an earlier-ended activity whose trail comes near its own is still
-- queued, so overlapping activities are always captured oldest first, whatever order they were uploaded or claimed
-- in. Concurrent captures of the same cells are serialised by transaction advisory locks on coarse grid regions,
-- taken with try-lock: a worker never waits on another, it defers the job and moves on (so no deadlocks either).
-- An activity uploaded after a later, overlapping one was already captured is still captured late (and so loses
-- those cells): the contest rules (step 11) decide what that should mean.
--
-- No cap on loop size or capture time (owner's call, step 10): a huge loop just takes longer. Retries back off and
-- stop after max_attempts; a worker that dies mid-job leaves its lease to expire and the job is claimed again.

-- 'failed': capture kept erroring after every retry; the activity earns nothing until it is re-queued.
alter type public.activity_status add value if not exists 'failed';

create extension if not exists pg_cron with schema pg_catalog;

-- Worker tuning, one row.
create table private.capture_worker_config (
  id boolean primary key default true check (id),
  max_attempts integer not null check (max_attempts >= 1),
  -- Backoff after a failed attempt: retry_base_s * 2^(attempt - 1), capped at retry_max_s.
  retry_base_s integer not null check (retry_base_s > 0),
  retry_max_s integer not null check (retry_max_s >= retry_base_s),
  -- A claimed job whose worker never started it (crash between claim and work) is claimable again after this.
  -- A job being worked on holds its row lock, so it is never claimed twice however long it runs.
  lease_s integer not null check (lease_s > 0),
  -- A worker run stops claiming new jobs after this long (it still finishes the job in hand); cron starts the next.
  run_budget_s integer not null check (run_budget_s > 0),
  -- Side of a lock region (grid metres). Coarse, so an activity takes few locks.
  region_size_m double precision not null check (region_size_m > 0),
  -- An activity spanning more regions than this locks everything instead (exclusive global lock).
  max_region_locks integer not null check (max_region_locks >= 1),
  -- Trails further apart than this can't share a cell: 2 corridor half widths + a cell diagonal, rounded up.
  overlap_margin_m double precision not null check (overlap_margin_m > 0)
);

comment on table private.capture_worker_config is 'Capture worker tuning (queue retries, leases, lock regions).';

insert into private.capture_worker_config
  (max_attempts, retry_base_s, retry_max_s, lease_s, run_budget_s, region_size_m, max_region_locks, overlap_margin_m)
values
  (5, 30, 1800, 60, 50, 5000, 256, 50);

alter table private.capture_worker_config enable row level security;
revoke all on table private.capture_worker_config from public, anon, authenticated;

-- One row per activity waiting for (or in) capture; deleted once it is done or has failed for good.
create table private.capture_jobs (
  activity_id uuid primary key references public.activities (id) on delete cascade,
  -- Copied from the activity: jobs run in (ended_at, activity_id) order.
  ended_at timestamptz not null,
  -- Claims so far (a deferred claim gives its attempt back).
  attempts integer not null default 0 check (attempts >= 0),
  run_after timestamptz not null default now(),
  lease_until timestamptz,
  -- SQLSTATE of the last failure (never a message: it could carry trail data).
  last_error_code text,
  created_at timestamptz not null default now()
);

comment on table private.capture_jobs is 'Capture queue: activities waiting for the capture worker.';

create index capture_jobs_order_idx on private.capture_jobs (ended_at, activity_id);

alter table private.capture_jobs enable row level security;
revoke all on table private.capture_jobs from public, anon, authenticated;

-- What capture gave each activity, for its owner. Written only by the worker; the app subscribes over Realtime.
create table public.capture_results (
  activity_id uuid primary key references public.activities (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  -- 'done' or 'failed' (a check can't name 'failed' in the migration that adds it).
  status public.activity_status not null,
  -- Everything the activity covered (corridor + loops), the part that was unclaimed and is now the player's, and
  -- the part another player owns (a contest, step 11). Square metres, whole cells.
  covered_m2 double precision not null default 0 check (covered_m2 >= 0),
  new_m2 double precision not null default 0 check (new_m2 >= 0),
  challenged_m2 double precision not null default 0 check (challenged_m2 >= 0),
  loop_area_m2 double precision not null default 0 check (loop_area_m2 >= 0),
  processed_at timestamptz not null default now()
);

comment on table public.capture_results is
  'Capture outcome per activity (owner-only). Written only by the capture worker; published to Realtime.';

create index capture_results_owner_id_idx on public.capture_results (owner_id);

alter table public.capture_results enable row level security;
revoke all on table public.capture_results from anon, authenticated;
grant select on table public.capture_results to authenticated;

create policy "capture_results: owner can read"
  on public.capture_results for select
  to authenticated
  using ((select auth.uid()) = owner_id);

alter publication supabase_realtime add table public.capture_results;

-- Every new activity joins the queue (inserts come only from private.insert_activity).
create function private.enqueue_capture()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into private.capture_jobs (activity_id, ended_at)
  values (new.id, new.ended_at)
  on conflict (activity_id) do nothing;
  return null;
end;
$$;

create trigger activities_enqueue_capture
  after insert on public.activities
  for each row execute function private.enqueue_capture();

-- Activities uploaded before the worker existed.
insert into private.capture_jobs (activity_id, ended_at)
select a.id, a.ended_at from public.activities a where a.status in ('pending', 'processing')
on conflict (activity_id) do nothing;

-- Puts an activity back in the queue (operators only: re-processing gives the same result while nothing that
-- overlaps it was captured in between).
create function private.requeue_capture(p_activity_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into private.capture_jobs (activity_id, ended_at)
  select a.id, a.ended_at from public.activities a where a.id = p_activity_id
  on conflict (activity_id) do update set attempts = 0, run_after = now(), lease_until = null, last_error_code = null;
  if not found then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;
  update public.activities a set status = 'pending' where a.id = p_activity_id;
end;
$$;

-- Claims the next due job in ended_at order (skipping ids this run already deferred) and marks it processing.
create function private.claim_capture_job(p_skip uuid[] default '{}')
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  claimed uuid;
begin
  with next_job as (
    select j.activity_id
      from private.capture_jobs j
     where j.run_after <= now()
       and (j.lease_until is null or j.lease_until <= now())
       and j.activity_id <> all (p_skip)
     order by j.ended_at, j.activity_id
     limit 1
     for update skip locked
  )
  update private.capture_jobs j
     set attempts = j.attempts + 1,
         lease_until = now() + make_interval(secs => (select c.lease_s from private.capture_worker_config c))
    from next_job
   where j.activity_id = next_job.activity_id
  returning j.activity_id into claimed;

  if claimed is not null then
    update public.activities a set status = 'processing' where a.id = claimed;
  end if;
  return claimed;
end;
$$;

-- Advisory lock key of one lock region (or of the whole grid, for rx = ry = null).
create function private.capture_region_key(p_rx integer, p_ry integer)
returns bigint
language sql
immutable
security invoker
set search_path = ''
as $$
  select pg_catalog.hashtextextended('qabza.capture_region:' || coalesce(p_rx || ':' || p_ry, 'all'), 0);
$$;

-- Try-locks (until commit) every region the activity's cells can fall in: its trail's grid bounding box, grown by
-- the widest corridor and a cell. False when any is held by another transaction. Every job also takes the global
-- key shared, so an activity spanning more than max_region_locks regions can lock everything with it exclusively.
create function private.try_lock_capture_regions(p_activity_id uuid)
returns boolean
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cfg private.capture_worker_config;
  box extensions.geometry;
  x0 integer;
  x1 integer;
  y0 integer;
  y1 integer;
  rx integer;
  ry integer;
begin
  select * into strict cfg from private.capture_worker_config;
  select extensions.st_expand(
           extensions.st_transform(a.trail::extensions.geometry, private.grid_srid()),
           (select max(c.corridor_half_width_m) from private.capture_config c) + private.grid_cell_size_m()
         )
    into box
    from public.activities a
   where a.id = p_activity_id;
  if box is null then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;

  x0 := floor(extensions.st_xmin(box) / cfg.region_size_m);
  x1 := floor(extensions.st_xmax(box) / cfg.region_size_m);
  y0 := floor(extensions.st_ymin(box) / cfg.region_size_m);
  y1 := floor(extensions.st_ymax(box) / cfg.region_size_m);

  if (x1 - x0 + 1)::bigint * (y1 - y0 + 1) > cfg.max_region_locks then
    return pg_catalog.pg_try_advisory_xact_lock(private.capture_region_key(null, null));
  end if;

  if not pg_catalog.pg_try_advisory_xact_lock_shared(private.capture_region_key(null, null)) then
    return false;
  end if;
  for rx in x0 .. x1 loop
    for ry in y0 .. y1 loop
      if not pg_catalog.pg_try_advisory_xact_lock(private.capture_region_key(rx, ry)) then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

-- Records a failed attempt: back off and retry, or give up after max_attempts ('retry' / 'failed' / 'gone').
create function private.fail_capture_job(p_activity_id uuid, p_error_code text)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cfg private.capture_worker_config;
  job private.capture_jobs;
begin
  select * into strict cfg from private.capture_worker_config;
  select * into job from private.capture_jobs j where j.activity_id = p_activity_id for update;
  if not found then
    return 'gone';
  end if;
  raise log 'capture job % attempt % failed: %', p_activity_id, job.attempts, p_error_code;

  if job.attempts >= cfg.max_attempts then
    delete from private.capture_jobs j where j.activity_id = p_activity_id;
    update public.activities a set status = 'failed' where a.id = p_activity_id;
    insert into public.capture_results as r (activity_id, owner_id, status)
    select a.id, a.owner_id, 'failed' from public.activities a where a.id = p_activity_id
    on conflict (activity_id) do update
      set status = excluded.status, covered_m2 = 0, new_m2 = 0, challenged_m2 = 0, loop_area_m2 = 0,
          processed_at = now();
    return 'failed';
  end if;

  update private.capture_jobs j
     set run_after = now() + make_interval(
           secs => least(cfg.retry_max_s, cfg.retry_base_s * 2 ^ greatest(job.attempts - 1, 0))
         ),
         lease_until = null,
         last_error_code = p_error_code
   where j.activity_id = p_activity_id;
  update public.activities a set status = 'pending' where a.id = p_activity_id;
  return 'retry';
end;
$$;

-- Captures one claimed activity: 'done', 'deferred' (an earlier overlapping activity is still queued, or another
-- worker holds one of its regions; the attempt is given back), or what fail_capture_job returns for a job whose
-- attempts ran out without an error (its worker died), or 'gone' if another worker already finished it.
create function private.process_capture_job(p_activity_id uuid)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cfg private.capture_worker_config;
  job private.capture_jobs;
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
  res record;
begin
  select * into strict cfg from private.capture_worker_config;
  select * into job from private.capture_jobs j where j.activity_id = p_activity_id for update;
  if not found then
    return 'gone';
  end if;
  if job.attempts > cfg.max_attempts then
    return private.fail_capture_job(p_activity_id, 'abandoned');
  end if;

  if exists (
       select 1
         from private.capture_jobs e
         join public.activities ea on ea.id = e.activity_id
         join public.activities me on me.id = p_activity_id
        where (e.ended_at, e.activity_id) < (job.ended_at, job.activity_id)
          and extensions.st_dwithin(ea.trail, me.trail, cfg.overlap_margin_m, false)
     )
     or not private.try_lock_capture_regions(p_activity_id) then
    update private.capture_jobs j
       set attempts = greatest(j.attempts - 1, 0), lease_until = null
     where j.activity_id = p_activity_id;
    update public.activities a set status = 'pending' where a.id = p_activity_id;
    return 'deferred';
  end if;

  select * into strict res from private.capture_activity(p_activity_id);

  insert into public.capture_results as r
    (activity_id, owner_id, status, covered_m2, new_m2, challenged_m2, loop_area_m2, processed_at)
  select a.id, a.owner_id, 'done',
         (res.captured + res.kept + res.challenged) * cell_m2, res.captured * cell_m2, res.challenged * cell_m2,
         a.loop_area_m2, now()
    from public.activities a
   where a.id = p_activity_id
  on conflict (activity_id) do update
    set status = excluded.status, covered_m2 = excluded.covered_m2, new_m2 = excluded.new_m2,
        challenged_m2 = excluded.challenged_m2, loop_area_m2 = excluded.loop_area_m2,
        processed_at = excluded.processed_at;

  update public.activities a set status = 'done' where a.id = p_activity_id;
  delete from private.capture_jobs j where j.activity_id = p_activity_id;
  return 'done';
end;
$$;

-- One worker run (pg_cron): claim, capture, commit, repeat until the queue is empty or run_budget_s has passed.
-- Each claim and each capture commits on its own, so a crash loses at most the job in hand. A procedure that
-- commits can't carry a SET clause, so it has no pinned search_path: every name in it is schema-qualified.
create procedure private.run_capture_worker()
language plpgsql
as $$
declare
  started timestamptz := pg_catalog.clock_timestamp();
  budget interval;
  skip uuid[] := '{}';
  job uuid;
  outcome text;
  code text;
begin
  select pg_catalog.make_interval(secs => c.run_budget_s) into strict budget from private.capture_worker_config c;
  loop
    exit when pg_catalog.clock_timestamp() - started > budget;
    job := private.claim_capture_job(skip);
    commit;
    exit when job is null;
    begin
      outcome := private.process_capture_job(job);
    exception when others then
      get stacked diagnostics code = returned_sqlstate;
      outcome := private.fail_capture_job(job, code);
    end;
    if outcome = 'deferred' then
      skip := skip || job;
    end if;
    commit;
  end loop;
end;
$$;

comment on procedure private.run_capture_worker() is
  'Capture worker run, scheduled by pg_cron (capture-worker-1/2). Safe to run concurrently.';

-- Two workers, so one huge activity doesn't hold up everyone else's.
select cron.schedule('capture-worker-1', '10 seconds', 'call private.run_capture_worker()');
select cron.schedule('capture-worker-2', '10 seconds', 'call private.run_capture_worker()');

revoke all on function private.enqueue_capture() from public, anon, authenticated;
revoke all on function private.requeue_capture(uuid) from public, anon, authenticated;
revoke all on function private.claim_capture_job(uuid[]) from public, anon, authenticated;
revoke all on function private.capture_region_key(integer, integer) from public, anon, authenticated;
revoke all on function private.try_lock_capture_regions(uuid) from public, anon, authenticated;
revoke all on function private.fail_capture_job(uuid, text) from public, anon, authenticated;
revoke all on function private.process_capture_job(uuid) from public, anon, authenticated;
revoke all on procedure private.run_capture_worker() from public, anon, authenticated;
