-- History and profile stats (step 13): the player's own activities, one activity with its trail, and their totals.
-- Read-only and security invoker: the RLS on activities, capture_results and cells keeps every row the caller's own,
-- and each query also filters on auth.uid() so it uses the owner indexes.

-- The history list pages newest first by (started_at, id).
create index activities_owner_started_idx on public.activities (owner_id, started_at desc, id desc);

-- The cell size is a constant the profile's area total needs (cells x size^2); reading it reveals nothing.
grant execute on function private.grid_cell_size_m() to authenticated;

-- Time spent moving: each segment's first fix to its last (M = fix time, epoch ms), so pauses don't count.
create function private.moving_seconds(p_trail extensions.geography)
returns double precision
language sql
immutable
strict
parallel safe
security invoker
set search_path = ''
as $$
  select coalesce(sum(extensions.st_m(extensions.st_endpoint(d.geom))
                      - extensions.st_m(extensions.st_startpoint(d.geom))), 0) / 1000.0
    from extensions.st_dump(p_trail::extensions.geometry) d
$$;

revoke all on function private.moving_seconds(extensions.geography) from public, anon, authenticated;
grant execute on function private.moving_seconds(extensions.geography) to authenticated;

-- One page of the caller's activities, newest first. Pass the last row's started_at and id to get the next page.
-- Area columns are null until the capture worker has finished the activity.
create function public.my_activities(
  before_started_at timestamptz default null,
  before_id uuid default null,
  page_size integer default 30
)
returns table (
  id uuid,
  type public.activity_type,
  status public.activity_status,
  started_at timestamptz,
  ended_at timestamptz,
  distance_m double precision,
  moving_s double precision,
  new_m2 double precision,
  taken_m2 double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, private.moving_seconds(a.trail),
         r.new_m2, r.taken_m2
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and (my_activities.before_started_at is null
          or (a.started_at, a.id) < (my_activities.before_started_at,
                                     coalesce(my_activities.before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
   order by a.started_at desc, a.id desc
   limit least(greatest(coalesce(my_activities.page_size, 30), 1), 100)
$$;

comment on function public.my_activities(timestamptz, uuid, integer) is
  'The caller''s activities, newest first, keyset-paged (max 100 per page). Owner-only through RLS.';

-- One of the caller's activities with its trail (GeoJSON MultiLineString, one line per segment, lng/lat only:
-- fix times stay server-side) and its capture breakdown. No row for someone else's activity.
create function public.my_activity(activity_id uuid)
returns table (
  id uuid,
  type public.activity_type,
  status public.activity_status,
  started_at timestamptz,
  ended_at timestamptz,
  distance_m double precision,
  moving_s double precision,
  covered_m2 double precision,
  new_m2 double precision,
  taken_m2 double precision,
  too_late_m2 double precision,
  loop_area_m2 double precision,
  trail json
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, private.moving_seconds(a.trail),
         r.covered_m2, r.new_m2, r.taken_m2, r.too_late_m2, r.loop_area_m2,
         extensions.st_asgeojson(extensions.st_force2d(a.trail::extensions.geometry), 6)::json
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and a.id = my_activity.activity_id
$$;

comment on function public.my_activity(uuid) is
  'One of the caller''s activities with its trail (GeoJSON, no timestamps) and capture breakdown. Owner-only.';

-- The caller's totals: area held now (own cells, the same number the territory card shows), activities, distance.
create function public.my_stats()
returns table (area_held_m2 double precision, activity_count bigint, distance_m double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select (select count(*) from public.cells c where c.owner_id = (select auth.uid()))
           * private.grid_cell_size_m() ^ 2,
         count(a.id),
         coalesce(sum(a.distance_m), 0)
    from public.activities a
   where a.owner_id = (select auth.uid())
$$;

comment on function public.my_stats() is
  'The caller''s area held (own cells x cell area), activity count and total distance. Owner-only.';

revoke all on function public.my_activities(timestamptz, uuid, integer) from public, anon;
revoke all on function public.my_activity(uuid) from public, anon;
revoke all on function public.my_stats() from public, anon;
grant execute on function public.my_activities(timestamptz, uuid, integer) to authenticated;
grant execute on function public.my_activity(uuid) to authenticated;
grant execute on function public.my_stats() to authenticated;
