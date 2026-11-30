-- Trail (corridor) capture, game-design.md §2–§4. An uploaded trail is cleaned (inaccurate fixes, speed spikes and
-- jumps dropped; split at pauses, signal gaps and impossible steps), buffered into a corridor on geography, and the
-- corridor is turned into grid cells. Cells are ownership bookkeeping, never shown as such.
--
-- Grid (decided in step 8, §7 q3): h3 isn't available on Supabase, so cells are 10 m squares in EPSG:6933
-- (EASE-Grid 2.0: global, equal-area, metres, true scale at 30°N = mid Pakistan, no zone seams). A cell is keyed by
-- integers (cx, cy) = floor(projected x / 10, projected y / 10) and is covered when its centre lies in the corridor.

-- Grid constants are not tuning: changing either re-keys every cell, so they're immutable functions, not config rows.
create function private.grid_srid()
returns integer
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$ select 6933 $$;

create function private.grid_cell_size_m()
returns double precision
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$ select 10.0::double precision $$;

-- Capture tuning (CODING_PRACTICES "Geometry & Capture"): one row per activity type, units in the column names.
create table private.capture_config (
  activity_type public.activity_type primary key,
  -- Half the corridor width (20 m total to start, §7 q4).
  corridor_half_width_m double precision not null check (corridor_half_width_m > 0),
  -- Fixes reporting worse accuracy than this (or none) are dropped: bad GPS earns less, never more.
  accuracy_cutoff_m real not null check (accuracy_cutoff_m > 0),
  -- A step faster than this between two fixes is a GPS jump or a vehicle.
  max_speed_mps double precision not null check (max_speed_mps > 0),
  -- A step longer than this between two consecutive fixes is never joined, whatever the time between them.
  max_jump_m double precision not null check (max_jump_m > 0),
  -- No fix for longer than this splits the line (matches the app's GPS-lost banner, recorderConfig.gpsLostAfterMs):
  -- a straight line across lost signal earns nothing.
  max_gap_s double precision not null check (max_gap_s > 0),
  -- A cleaned piece with fewer fixes earns nothing (stray clusters of bad fixes that survived the spike check).
  min_piece_points integer not null check (min_piece_points >= 2)
);

comment on table private.capture_config is 'Corridor capture tuning per activity type (game-design.md §2).';

-- Speeds match the app's maxPlausibleSpeedMps; the accuracy cutoff matches its displayAccuracyCutoffM.
insert into private.capture_config
  (activity_type, corridor_half_width_m, accuracy_cutoff_m, max_speed_mps, max_jump_m, max_gap_s, min_piece_points)
values
  ('walk', 10, 30, 7, 100, 15, 3),
  ('run', 10, 30, 10, 150, 15, 3),
  ('cycle', 10, 30, 20, 300, 15, 3);

alter table private.capture_config enable row level security;
revoke all on table private.capture_config from public, anon, authenticated;

-- Who owns each cell. A row exists only once someone captured the cell; no row = unclaimed.
create table public.cells (
  cx integer not null,
  cy integer not null,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  -- The activity that captured the cell for its current owner, and when that activity ended. A later activity by
  -- the same owner keeps the cell without rewriting these, so re-processing any activity gives the same rows.
  activity_id uuid references public.activities (id) on delete set null,
  captured_at timestamptz not null,
  primary key (cx, cy)
);

comment on table public.cells is
  'Cell ownership on the 10 m EPSG:6933 grid (private.grid_*). Written only by the capture functions.';

create index cells_owner_id_idx on public.cells (owner_id);
create index cells_activity_id_idx on public.cells (activity_id);

alter table public.cells enable row level security;

-- Owners read their own cells for now. What other players may see (territory shapes, no timestamps or activity
-- ids) is step 12's decision.
revoke all on table public.cells from anon, authenticated;
grant select on table public.cells to authenticated;

create policy "cells: owner can read"
  on public.cells for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create type private.capture_outcome as enum (
  'captured',   -- unclaimed (or captured by this same activity on a previous run)
  'kept',       -- already the player's own
  'challenged'  -- another player's: recorded for the contest rules (step 11), ownership unchanged for now
);

-- What each activity covered, one row per cell. Replaced on every re-run of the activity.
create table private.activity_captures (
  activity_id uuid not null references public.activities (id) on delete cascade,
  cx integer not null,
  cy integer not null,
  outcome private.capture_outcome not null,
  primary key (activity_id, cx, cy)
);

alter table private.activity_captures enable row level security;
revoke all on table private.activity_captures from public, anon, authenticated;

-- Whether moving from fix a to fix b is plausible on foot/bike. A missing fix (segment edge) is not a valid step.
create function private.step_ok(
  a extensions.geometry, a_ts_ms double precision,
  b extensions.geometry, b_ts_ms double precision,
  max_speed_mps double precision, max_jump_m double precision
)
returns boolean
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  select case
    when a is null or b is null or b_ts_ms <= a_ts_ms then false
    else extensions.st_distance(a::extensions.geography, b::extensions.geography) <= max_jump_m
     and extensions.st_distance(a::extensions.geography, b::extensions.geography)
         / ((b_ts_ms - a_ts_ms) / 1000.0) <= max_speed_mps
  end;
$$;

-- The trail's fixes after filtering, as lines (4326) that never bridge a pause, a gap, or an impossible step.
-- 1. Fixes with no or too-coarse accuracy are dropped.
-- 2. A spike (a fix with an impossible step both in and out, or at a segment edge) is dropped: a lone teleport.
-- 3. The rest is split wherever the segment changes or a step is too long, too fast, or too far apart in time.
-- 4. Pieces with fewer than min_piece_points fixes are dropped.
create function private.clean_trail(p_activity_id uuid)
returns table (piece integer, geom extensions.geometry)
language sql
stable
security invoker
set search_path = ''
as $$
  with activity as (
    select a.trail, a.accuracies_m, c.*
      from public.activities a
      join private.capture_config c on c.activity_type = a.type
     where a.id = p_activity_id
  ), dumped as (
    select d.path[1] as seg,
           row_number() over (order by d.path[1], d.path[2]) as ord,
           d.geom
      from activity, extensions.st_dumppoints(activity.trail::extensions.geometry) d
  ), accurate as (
    select d.seg, d.ord, d.geom, extensions.st_m(d.geom) as ts_ms
      from dumped d, activity
     where activity.accuracies_m[d.ord::integer] <= activity.accuracy_cutoff_m
  ), stepped as (
    select p.*,
           private.step_ok(lag(p.geom) over w, lag(p.ts_ms) over w, p.geom, p.ts_ms,
                           activity.max_speed_mps, activity.max_jump_m) as in_ok,
           private.step_ok(p.geom, p.ts_ms, lead(p.geom) over w, lead(p.ts_ms) over w,
                           activity.max_speed_mps, activity.max_jump_m) as out_ok
      from accurate p, activity
    window w as (partition by p.seg order by p.ord)
  ), despiked as (
    select s.seg, s.ord, s.geom, s.ts_ms
      from stepped s
     where s.in_ok or s.out_ok
  ), breaks as (
    select d.*,
           case
             when lag(d.seg) over w is distinct from d.seg then 1
             when (d.ts_ms - lag(d.ts_ms) over w) / 1000.0 > activity.max_gap_s then 1
             when not private.step_ok(lag(d.geom) over w, lag(d.ts_ms) over w, d.geom, d.ts_ms,
                                      activity.max_speed_mps, activity.max_jump_m) then 1
             else 0
           end as brk
      from despiked d, activity
    window w as (order by d.ord)
  ), pieces as (
    select b.*, sum(b.brk) over (order by b.ord)::integer as piece
      from breaks b
  )
  select p.piece, extensions.st_makeline(p.geom order by p.ord)
    from pieces p, activity
   group by p.piece, activity.min_piece_points
  having count(*) >= activity.min_piece_points;
$$;

-- The corridor (4326 polygon) an activity earns: each cleaned piece buffered on geography (metres), then unioned.
create function private.trail_corridor(p_activity_id uuid)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select extensions.st_makevalid(extensions.st_union(
           extensions.st_buffer(t.geom::extensions.geography, c.corridor_half_width_m)::extensions.geometry
         ))
    from private.clean_trail(p_activity_id) t
    cross join public.activities a
    join private.capture_config c on c.activity_type = a.type
   where a.id = p_activity_id;
$$;

-- Grid cells whose centre lies in a 4326 area. The area is subdivided first so a long diagonal corridor only
-- scans the bounding boxes of its small pieces, not of the whole thing.
create function private.area_cells(p_area extensions.geometry)
returns table (cx integer, cy integer)
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  with parts as (
    select extensions.st_subdivide(extensions.st_transform(p_area, private.grid_srid()), 64) as g
  )
  select distinct x, y
    from parts,
         generate_series(floor(extensions.st_xmin(parts.g) / private.grid_cell_size_m())::integer,
                         floor(extensions.st_xmax(parts.g) / private.grid_cell_size_m())::integer) x,
         generate_series(floor(extensions.st_ymin(parts.g) / private.grid_cell_size_m())::integer,
                         floor(extensions.st_ymax(parts.g) / private.grid_cell_size_m())::integer) y
   where extensions.st_intersects(
           parts.g,
           extensions.st_setsrid(
             extensions.st_makepoint((x + 0.5) * private.grid_cell_size_m(), (y + 0.5) * private.grid_cell_size_m()),
             private.grid_srid()
           )
         );
$$;

-- The 4326 square of a cell (for tests, debugging and the territory layer later).
create function private.cell_geom(p_cx integer, p_cy integer)
returns extensions.geometry
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  select extensions.st_transform(
           extensions.st_makeenvelope(p_cx * private.grid_cell_size_m(), p_cy * private.grid_cell_size_m(),
                                      (p_cx + 1) * private.grid_cell_size_m(), (p_cy + 1) * private.grid_cell_size_m(),
                                      private.grid_srid()),
           4326);
$$;

-- Applies an activity's corridor capture. Idempotent: running it again for the same activity (with no other
-- activity processed in between) leaves cells and activity_captures exactly as they were. Only unclaimed cells
-- change hands; the player's own cells are kept as they are and other players' cells are recorded as challenged.
-- Called by the capture worker (step 10), never by clients.
create function private.capture_corridor(p_activity_id uuid)
returns table (captured integer, kept integer, challenged integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cxs integer[];
  cys integer[];
begin
  -- Serialise re-runs of the same activity.
  perform 1 from public.activities a where a.id = p_activity_id for update;
  if not found then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;

  select coalesce(array_agg(c.cx), '{}'), coalesce(array_agg(c.cy), '{}') into cxs, cys
    from private.area_cells(private.trail_corridor(p_activity_id)) c;

  delete from private.activity_captures ac where ac.activity_id = p_activity_id;

  -- Claim the unclaimed cells first, then classify against what's committed: if another activity claims the same
  -- cell concurrently, on conflict waits for it and this activity records the cell as challenged, not captured.
  insert into public.cells (cx, cy, owner_id, activity_id, captured_at)
  select cv.cx, cv.cy, a.owner_id, a.id, a.ended_at
    from unnest(cxs, cys) as cv (cx, cy), public.activities a
   where a.id = p_activity_id
  on conflict (cx, cy) do nothing;

  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select a.id, cv.cx, cv.cy,
         case
           when cl.activity_id = a.id then 'captured'
           when cl.owner_id = a.owner_id then 'kept'
           else 'challenged'
         end::private.capture_outcome
    from unnest(cxs, cys) as cv (cx, cy)
    join public.activities a on a.id = p_activity_id
    join public.cells cl on cl.cx = cv.cx and cl.cy = cv.cy;

  return query
    select (count(*) filter (where ac.outcome = 'captured'))::integer,
           (count(*) filter (where ac.outcome = 'kept'))::integer,
           (count(*) filter (where ac.outcome = 'challenged'))::integer
      from private.activity_captures ac
     where ac.activity_id = p_activity_id;
end;
$$;

comment on function private.capture_corridor(uuid) is
  'Corridor capture for one activity (unclaimed cells only; contests are step 11). Idempotent per activity.';

revoke all on function private.grid_srid() from public, anon, authenticated;
revoke all on function private.grid_cell_size_m() from public, anon, authenticated;
revoke all on function private.step_ok(extensions.geometry, double precision, extensions.geometry, double precision, double precision, double precision)
  from public, anon, authenticated;
revoke all on function private.clean_trail(uuid) from public, anon, authenticated;
revoke all on function private.trail_corridor(uuid) from public, anon, authenticated;
revoke all on function private.area_cells(extensions.geometry) from public, anon, authenticated;
revoke all on function private.cell_geom(integer, integer) from public, anon, authenticated;
revoke all on function private.capture_corridor(uuid) from public, anon, authenticated;
