-- Loop (enclosed area) capture, game-design.md §2. Wherever the cleaned route comes back within
-- loop_close_distance_m of itself (crossing itself counts too), the area it encloses is captured on top of the
-- corridor. Loops are found per cleaned piece, so a loop never spans a pause or a signal gap.
--
-- How (morphological closing): each piece is buffered by half the closing distance. Wherever the route returns
-- that close to an earlier point the buffer bands touch, so every enclosed area shows up as an interior ring (a hole)
-- of the buffer; figure-eights give one hole per lobe, self-intersections and drift are absorbed by the buffer, and
-- tails stay outside every ring. Each hole is grown back by the same distance so it reaches the route again; the
-- grown holes are unioned (adjoining loops merge) and made valid.
--
-- Minimum loop size (§7 q4, decided in step 9): none in practice. A loop too small to leave a hole inside the
-- closing band lies inside the corridor anyway, and a route that only runs ahead never closes. min_loop_area_m2 is
-- kept as a knob (0 for now) in case field tests show GPS jitter creating stray loops.

alter table private.capture_config
  -- The route closes a loop where it returns within this distance of an earlier point (20 m to start, §7 q4).
  add column loop_close_distance_m double precision not null default 20 check (loop_close_distance_m > 0),
  -- Enclosed areas smaller than this earn only their corridor.
  add column min_loop_area_m2 double precision not null default 0 check (min_loop_area_m2 >= 0);

alter table private.capture_config
  alter column loop_close_distance_m drop default,
  alter column min_loop_area_m2 drop default;

comment on table private.capture_config is 'Corridor and loop capture tuning per activity type (game-design.md §2).';

-- Area (m²) the activity's loops enclosed; null until the activity has been through capture. Owner-readable through
-- the existing activities select grant and policy; clients can't write it.
alter table public.activities
  add column loop_area_m2 double precision check (loop_area_m2 >= 0);

-- The enclosed areas (4326 polygon, null when there are none) an activity's loops capture.
create function private.trail_loops(p_activity_id uuid)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  with cfg as (
    select c.loop_close_distance_m / 2 as half_m, c.min_loop_area_m2
      from public.activities a
      join private.capture_config c on c.activity_type = a.type
     where a.id = p_activity_id
  ), bands as (
    select (extensions.st_dump(
             extensions.st_buffer(t.geom::extensions.geography, cfg.half_m)::extensions.geometry
           )).geom as g
      from private.clean_trail(p_activity_id) t, cfg
  ), loops as (
    select extensions.st_buffer(
             extensions.st_makepolygon(extensions.st_interiorringn(bands.g, n))::extensions.geography, cfg.half_m
           )::extensions.geometry as g
      from bands, cfg, generate_series(1, extensions.st_numinteriorrings(bands.g)) n
  )
  select extensions.st_makevalid(extensions.st_union(loops.g))
    from loops, cfg
   where extensions.st_area(loops.g::extensions.geography) >= cfg.min_loop_area_m2;
$$;

-- Applies an activity's capture: corridor plus enclosed loops, as one set of cells. Idempotent: running it again for
-- the same activity (with no other activity processed in between) leaves cells, activity_captures and loop_area_m2
-- exactly as they were. Only unclaimed cells change hands; the player's own cells are kept as they are and other
-- players' cells are recorded as challenged. Called by the capture worker (step 10), never by clients.
-- Replaces step 8's private.capture_corridor (nothing called it yet).
drop function private.capture_corridor(uuid);

create function private.capture_activity(p_activity_id uuid)
returns table (captured integer, kept integer, challenged integer)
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

comment on function private.capture_activity(uuid) is
  'Corridor + loop capture for one activity (unclaimed cells only; contests are step 11). Idempotent per activity.';

revoke all on function private.trail_loops(uuid) from public, anon, authenticated;
revoke all on function private.capture_activity(uuid) from public, anon, authenticated;
