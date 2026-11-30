-- Step 11: contest rules (game-design.md §3). The most recent claim wins and territory never decays.
--
-- A cell's claim is (captured_at, activity_id): the ended_at and id of the activity that last claimed it. Every
-- activity that covers a cell leaves it with the newer of its own claim and the cell's, so the final owner of a cell
-- is the owner of the most recent covering activity, whatever order activities are processed in. An activity
-- uploaded late (after a later, overlapping one was captured) only wins the cells where it is still the newest; the
-- rest are recorded as 'too_late'. Ties on ended_at go to the larger activity id, so the result is deterministic.

alter type private.capture_outcome rename value 'challenged' to 'too_late';
alter type private.capture_outcome add value 'taken';

comment on type private.capture_outcome is
  'captured: was unclaimed; kept: already the player''s; taken: won from another player (newer claim); '
  'too_late: another player''s, whose claim is newer (a late upload).';

comment on table public.cells is
  'Cell ownership on the 10 m EPSG:6933 grid (private.grid_*). activity_id/captured_at are the most recent claim; '
  'written only by the capture rule functions.';

-- Whether a claim (activity ended at p_at, id p_id) beats the cell's current claim. A cell whose claiming activity
-- was deleted (activity_id null) loses ties.
create function private.claim_is_newer(
  p_at timestamptz, p_id uuid, p_cell_at timestamptz, p_cell_activity_id uuid
)
returns boolean
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  select (p_cell_at, coalesce(p_cell_activity_id, '00000000-0000-0000-0000-000000000000'::uuid)) < (p_at, p_id);
$$;

-- Rule 1, unclaimed area: the player captures it. Returns the cells it claimed.
create function private.claim_unclaimed_cells(p_activity_id uuid, p_cxs integer[], p_cys integer[])
returns table (cx integer, cy integer)
language sql
volatile
security invoker
set search_path = ''
as $$
  insert into public.cells as c (cx, cy, owner_id, activity_id, captured_at)
  select cv.cx, cv.cy, a.owner_id, a.id, a.ended_at
    from unnest(p_cxs, p_cys) as cv (cx, cy), public.activities a
   where a.id = p_activity_id
  on conflict (cx, cy) do nothing
  returning c.cx, c.cy;
$$;

-- Rule 2, your own territory: you keep it. The newer visit becomes the cell's claim, so a rival's older activity
-- uploaded late can't take a cell its owner visited since. Returns every own cell covered.
create function private.keep_own_cells(p_activity_id uuid, p_cxs integer[], p_cys integer[])
returns table (cx integer, cy integer)
language sql
volatile
security invoker
set search_path = ''
as $$
  with own as (
    select cl.cx, cl.cy
      from unnest(p_cxs, p_cys) as cv (cx, cy)
      join public.cells cl on cl.cx = cv.cx and cl.cy = cv.cy
      join public.activities a on a.id = p_activity_id
     where cl.owner_id = a.owner_id
       for update of cl
  ), refreshed as (
    update public.cells cl
       set activity_id = a.id, captured_at = a.ended_at
      from own, public.activities a
     where a.id = p_activity_id
       and cl.cx = own.cx and cl.cy = own.cy
       and cl.owner_id = a.owner_id
       and private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id)
  )
  select own.cx, own.cy from own;
$$;

-- Rule 3, another player's territory: the most recent claim wins. Returns every rival cell covered and whether
-- this activity won it. Rows are locked as they're read (rules 2 and 3), so a concurrent capture can't slip between
-- reading a cell and recording its outcome.
create function private.contest_cells(p_activity_id uuid, p_cxs integer[], p_cys integer[])
returns table (cx integer, cy integer, won boolean)
language sql
volatile
security invoker
set search_path = ''
as $$
  with rival as (
    select cl.cx, cl.cy, private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id) as won
      from unnest(p_cxs, p_cys) as cv (cx, cy)
      join public.cells cl on cl.cx = cv.cx and cl.cy = cv.cy
      join public.activities a on a.id = p_activity_id
     where cl.owner_id <> a.owner_id
       for update of cl
  ), taken as (
    update public.cells cl
       set owner_id = a.owner_id, activity_id = a.id, captured_at = a.ended_at
      from rival, public.activities a
     where a.id = p_activity_id
       and rival.won
       and cl.cx = rival.cx and cl.cy = rival.cy
       and cl.owner_id <> a.owner_id
       and private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id)
    returning cl.cx, cl.cy
  )
  -- A win is what the update actually changed, never the snapshot's guess.
  select rival.cx, rival.cy, taken.cx is not null
    from rival left join taken on taken.cx = rival.cx and taken.cy = rival.cy;
$$;

-- The return type changes (challenged → taken + too_late), so the function is replaced rather than redefined.
drop function private.capture_activity(uuid);

-- Applies an activity's capture: corridor plus enclosed loops, as one set of cells, through the three rules above.
-- Idempotent: running it again for the same activity (with no other activity processed in between) leaves cells,
-- activity_captures and loop_area_m2 exactly as they were. Called by the capture worker, never by clients. The
-- worker's region locks keep overlapping activities from running at once.
create function private.capture_activity(p_activity_id uuid)
returns table (captured integer, kept integer, taken integer, too_late integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  corridor extensions.geometry;
  loops extensions.geometry;
  cxs integer[];
  cys integer[];
  prev_cxs integer[];
  prev_cys integer[];
  prev_outcomes private.capture_outcome[];
begin
  -- Serialise re-runs of the same activity.
  perform 1 from public.activities a where a.id = p_activity_id for update;
  if not found then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;

  corridor := private.trail_corridor(p_activity_id);
  loops := private.trail_loops(p_activity_id);

  select coalesce(array_agg(c.cx), '{}'), coalesce(array_agg(c.cy), '{}') into cxs, cys
    from private.area_cells(
           case when loops is null then corridor else extensions.st_union(corridor, loops) end
         ) c;

  update public.activities a
     set loop_area_m2 = coalesce(extensions.st_area(loops::extensions.geography), 0)
   where a.id = p_activity_id;

  with d as (
    delete from private.activity_captures ac where ac.activity_id = p_activity_id
    returning ac.cx, ac.cy, ac.outcome
  )
  select array_agg(d.cx), array_agg(d.cy), array_agg(d.outcome) into prev_cxs, prev_cys, prev_outcomes from d;

  -- On a re-run, a cell this activity can't change (it holds the claim, or a newer one does) keeps the outcome its
  -- earlier run recorded, so its result is stable even if newer activities took cells from it since.
  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, prev.cx, prev.cy, prev.outcome
    from unnest(prev_cxs, prev_cys, prev_outcomes) as prev (cx, cy, outcome)
    join unnest(cxs, cys) as cv (cx, cy) on cv.cx = prev.cx and cv.cy = prev.cy
    join public.cells cl on cl.cx = prev.cx and cl.cy = prev.cy
    join public.activities a on a.id = p_activity_id
   where not private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id);

  -- Contest before keep: cells taken here are the player's own by the time keep_own_cells runs, and the first
  -- recorded outcome for a cell stands.
  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, r.cx, r.cy, case when r.won then 'taken' else 'too_late' end::private.capture_outcome
    from private.contest_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, r.cx, r.cy, 'kept'
    from private.keep_own_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, r.cx, r.cy, 'captured'
    from private.claim_unclaimed_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  return query
    select (count(*) filter (where ac.outcome = 'captured'))::integer,
           (count(*) filter (where ac.outcome = 'kept'))::integer,
           (count(*) filter (where ac.outcome = 'taken'))::integer,
           (count(*) filter (where ac.outcome = 'too_late'))::integer
      from private.activity_captures ac
     where ac.activity_id = p_activity_id;
end;
$$;

comment on function private.capture_activity(uuid) is
  'Corridor + loop capture for one activity under the contest rules (most recent claim wins). Idempotent.';

-- capture_results: "challenged" now splits into area taken from other players and area they claimed more recently.
alter table public.capture_results rename column challenged_m2 to taken_m2;
alter table public.capture_results
  add column too_late_m2 double precision not null default 0 check (too_late_m2 >= 0);

comment on column public.capture_results.taken_m2 is 'Area won from other players (this activity is the newer claim).';
comment on column public.capture_results.too_late_m2 is
  'Area other players claimed more recently than this activity ended (a late upload); ownership unchanged.';

-- Unchanged from step 10 except the result columns.
create or replace function private.fail_capture_job(p_activity_id uuid, p_error_code text)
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
      set status = excluded.status, covered_m2 = 0, new_m2 = 0, taken_m2 = 0, too_late_m2 = 0, loop_area_m2 = 0,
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

-- Unchanged from step 10 except the result columns.
create or replace function private.process_capture_job(p_activity_id uuid)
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
    (activity_id, owner_id, status, covered_m2, new_m2, taken_m2, too_late_m2, loop_area_m2, processed_at)
  select a.id, a.owner_id, 'done',
         (res.captured + res.kept + res.taken + res.too_late) * cell_m2, res.captured * cell_m2,
         res.taken * cell_m2, res.too_late * cell_m2, a.loop_area_m2, now()
    from public.activities a
   where a.id = p_activity_id
  on conflict (activity_id) do update
    set status = excluded.status, covered_m2 = excluded.covered_m2, new_m2 = excluded.new_m2,
        taken_m2 = excluded.taken_m2, too_late_m2 = excluded.too_late_m2, loop_area_m2 = excluded.loop_area_m2,
        processed_at = excluded.processed_at;

  update public.activities a set status = 'done' where a.id = p_activity_id;
  delete from private.capture_jobs j where j.activity_id = p_activity_id;
  return 'done';
end;
$$;

revoke all on function private.claim_is_newer(timestamptz, uuid, timestamptz, uuid) from public, anon, authenticated;
revoke all on function private.claim_unclaimed_cells(uuid, integer[], integer[]) from public, anon, authenticated;
revoke all on function private.keep_own_cells(uuid, integer[], integer[]) from public, anon, authenticated;
revoke all on function private.contest_cells(uuid, integer[], integer[]) from public, anon, authenticated;
revoke all on function private.capture_activity(uuid) from public, anon, authenticated;
