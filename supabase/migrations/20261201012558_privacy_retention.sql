-- Privacy zones, route simplification, raw-trail retention and data export (step 14, game-design.md §5, decided
-- with the owner):
-- * A privacy zone is a circle (100-1000 m, up to 5 per player) around a place the player marks. Fixes inside a zone
--   are dropped before a trail is stored, capture never claims a cell whose centre is inside one, and adding a zone
--   also strips stored trails and routes and releases the player's own cells inside it.
-- * Every activity keeps a simplified route (no fix times) for the history map until the account is deleted; the raw
--   trail (fix times + accuracies) is deleted 30 days after the activity once capture is finished with it.
-- * Moving time is stored on the activity, so history keeps working once the raw trail is gone.

-- Config ---------------------------------------------------------------------------------------------------------

create table private.privacy_config (
  id boolean primary key default true check (id),
  zone_min_radius_m integer not null check (zone_min_radius_m > 0),
  zone_max_radius_m integer not null,
  max_zones_per_player integer not null check (max_zones_per_player >= 1),
  -- Douglas-Peucker tolerance (grid metres) for the stored route.
  route_simplify_tolerance_m double precision not null check (route_simplify_tolerance_m >= 0),
  -- Raw trails older than this (by ended_at) are deleted once capture no longer needs them.
  raw_trail_retention_days integer not null check (raw_trail_retention_days >= 1),
  check (zone_max_radius_m >= zone_min_radius_m)
);

comment on table private.privacy_config is 'Privacy zone limits, route simplification and raw-trail retention.';

insert into private.privacy_config
  (zone_min_radius_m, zone_max_radius_m, max_zones_per_player, route_simplify_tolerance_m, raw_trail_retention_days)
values (100, 1000, 5, 5, 30);

alter table private.privacy_config enable row level security;
revoke all on table private.privacy_config from public, anon, authenticated;

-- Privacy zones ----------------------------------------------------------------------------------------------------

create table public.privacy_zones (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  -- Optional name so the player can tell zones apart ("Home"); never shown to anyone else.
  label text check (label is null or char_length(label) between 1 and 40),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  -- Bounds live in private.privacy_config and are checked by private.add_privacy_zone (the only insert path).
  radius_m integer not null check (radius_m > 0),
  center extensions.geography(Point, 4326)
    generated always as (extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography) stored,
  created_at timestamptz not null default now()
);

comment on table public.privacy_zones is
  'Circles where a player''s fixes are never stored and no territory is claimed. Owner-only; added through '
  'public.add_privacy_zone().';

create index privacy_zones_owner_id_idx on public.privacy_zones (owner_id);

alter table public.privacy_zones enable row level security;

-- Clients read and delete their own zones. Inserts go through add_privacy_zone (limits + the retroactive cleanup);
-- there is no update: moving or resizing a zone is delete + add, which applies the new circle to stored data.
revoke all on table public.privacy_zones from anon, authenticated;
grant select (id, owner_id, label, lat, lng, radius_m, created_at), delete on table public.privacy_zones to authenticated;

create policy "privacy_zones: owner can read"
  on public.privacy_zones for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "privacy_zones: owner can delete"
  on public.privacy_zones for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- The union of a player's zones as a 4326 polygon (null when they have none). The buffer polygon's corners are on the
-- circle and its edges inside it, so the radius is grown by 1/cos(pi/64) to make the polygon cover the whole circle.
create function private.zone_area(p_owner uuid)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select extensions.st_union(
           extensions.st_buffer(z.center, z.radius_m / cos(pi() / 64), 'quad_segs=16')::extensions.geometry
         )
    from public.privacy_zones z
   where z.owner_id = p_owner;
$$;

-- A trail with every fix inside the owner's zones removed. A segment is split where fixes were removed (the line
-- never bridges a zone) and pieces left with a single fix are dropped. Accuracies follow the kept fixes. Returns a null
-- trail and accuracies (and 0 points) when nothing is left.
create function private.strip_zones(p_owner uuid, p_trail extensions.geography, p_accuracies real[])
returns table (trail extensions.geography, accuracies_m real[], point_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with zones as (
    select z.center, z.radius_m from public.privacy_zones z where z.owner_id = p_owner
  ), pts as (
    select d.path[1] as seg,
           row_number() over (order by d.path[1], d.path[2]) as ord,
           d.geom,
           exists (
             select 1 from zones z
              where extensions.st_dwithin(d.geom::extensions.geography, z.center, z.radius_m, false)
           ) as hidden
      from extensions.st_dumppoints(p_trail::extensions.geometry) d
  ), runs as (
    -- Every hidden fix starts a new run, so the kept fixes on either side of a zone land in different runs.
    select p.*, sum(p.hidden::integer) over (partition by p.seg order by p.ord) as run
      from pts p
  ), kept as (
    select r.seg, r.run, r.ord, r.geom, count(*) over (partition by r.seg, r.run) as n
      from runs r
     where not r.hidden
  ), good as (
    select k.* from kept k where k.n >= 2
  ), lines as (
    select g.seg, g.run, extensions.st_makeline(g.geom order by g.ord) as geom
      from good g
     group by g.seg, g.run
  )
  select (select extensions.st_multi(extensions.st_collect(l.geom order by l.seg, l.run))::extensions.geography
            from lines l),
         (select array_agg(p_accuracies[g.ord::integer] order by g.ord) from good g),
         (select count(*)::integer from good);
$$;

-- The route kept for the history map: the trail in 2D, simplified in grid metres. Null for a null trail.
create function private.simplify_route(p_trail extensions.geography)
returns extensions.geography
language sql
stable
security invoker
set search_path = ''
as $$
  select extensions.st_multi(extensions.st_transform(
           extensions.st_simplify(
             extensions.st_transform(extensions.st_force2d(p_trail::extensions.geometry), private.grid_srid()),
             (select c.route_simplify_tolerance_m from private.privacy_config c),
             true
           ),
           4326
         ))::extensions.geography
   where p_trail is not null;
$$;

-- A route with the given area cut out (null when nothing is left).
create function private.clip_route(p_route extensions.geography, p_area extensions.geometry)
returns extensions.geography
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
           when p_route is null or p_area is null then p_route
           when extensions.st_isempty(c.g) then null
           else c.g::extensions.geography
         end
    from (select extensions.st_multi(extensions.st_collectionextract(
                   extensions.st_difference(p_route::extensions.geometry, p_area), 2)) as g) c;
$$;

-- Activities: stored moving time and route, raw trail can go ------------------------------------------------------

alter table public.activities
  -- Each segment's first fix to its last, computed from the full upload (before zone stripping or retention).
  add column moving_s double precision check (moving_s >= 0),
  -- Simplified 2D route for the history map (zones cut out, no fix times). Kept until the account is deleted.
  add column route extensions.geography(MultiLineString, 4326),
  alter column trail drop not null,
  alter column accuracies_m drop not null,
  drop constraint activities_point_count_check,
  drop constraint activities_check1;

update public.activities a
   set moving_s = private.moving_seconds(a.trail),
       route = private.simplify_route(a.trail);

alter table public.activities
  alter column moving_s set not null,
  -- point_count = fixes stored in the raw trail (0 when zones hid all of them); it stays as a record once the raw
  -- trail is deleted.
  add constraint activities_point_count_check check (point_count >= 0),
  add constraint activities_raw_trail_check check (
    (trail is null and accuracies_m is null)
    or (trail is not null and cardinality(accuracies_m) = point_count and point_count >= 2)
  );

comment on column public.activities.trail is
  'Raw fixes (M = fix time, epoch ms), zones removed. Deleted after private.privacy_config.raw_trail_retention_days.';
comment on column public.activities.route is
  'Simplified route without fix times (zones removed), shown in history. Kept until the account is deleted.';

-- The retention job looks for raw trails by age.
create index activities_raw_trail_ended_idx on public.activities (ended_at) where trail is not null;

-- Every new activity (inserted only by private.insert_activity, or by tests) gets its moving time from the full trail,
-- then loses the fixes inside the owner's zones, then gets its route. The owner's profile row is locked (key share)
-- first, so this waits for a zone being added at the same moment and then sees it.
create function private.prepare_activity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.trail is null then
    raise exception 'an activity needs a trail' using errcode = '22023';
  end if;
  perform 1 from public.profiles p where p.id = new.owner_id for key share;
  new.moving_s := coalesce(new.moving_s, private.moving_seconds(new.trail));
  if exists (select 1 from public.privacy_zones z where z.owner_id = new.owner_id) then
    select s.trail, s.accuracies_m, s.point_count
      into new.trail, new.accuracies_m, new.point_count
      from private.strip_zones(new.owner_id, new.trail, new.accuracies_m) s;
  end if;
  new.route := private.simplify_route(new.trail);
  return new;
end;
$$;

create trigger activities_prepare
  before insert on public.activities
  for each row execute function private.prepare_activity();

-- Capture leaves zones alone --------------------------------------------------------------------------------------

-- The corridor and loops a capture uses now have the owner's zones cut out, so no cell with its centre in a zone is
-- claimed and loop_area_m2 counts only the area actually earned. The step 8/9 bodies stay under raw_* names.
alter function private.trail_corridor(uuid) rename to raw_trail_corridor;
alter function private.trail_loops(uuid) rename to raw_trail_loops;

create function private.without_zones(p_activity_id uuid, p_area extensions.geometry)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select case
           when p_area is null or z.area is null then p_area
           else (select case when extensions.st_isempty(d.g) then null else d.g end
                   from (select extensions.st_makevalid(extensions.st_difference(p_area, z.area)) as g) d)
         end
    from (select private.zone_area(a.owner_id) as area from public.activities a where a.id = p_activity_id) z;
$$;

create function private.trail_corridor(p_activity_id uuid)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select private.without_zones(p_activity_id, private.raw_trail_corridor(p_activity_id));
$$;

create function private.trail_loops(p_activity_id uuid)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select private.without_zones(p_activity_id, private.raw_trail_loops(p_activity_id));
$$;

-- An activity with no stored trail (zones hid every fix) touches no region, so it needs no lock: it is captured as
-- nothing. The step 12 body stays as try_lock_trail_regions.
alter function private.try_lock_capture_regions(uuid) rename to try_lock_trail_regions;

create function private.try_lock_capture_regions(p_activity_id uuid)
returns boolean
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.activities a where a.id = p_activity_id and a.trail is null) then
    return true;
  end if;
  return private.try_lock_trail_regions(p_activity_id);
end;
$$;

-- Re-running capture needs the raw trail; once retention has deleted it the activity's result is final.
create or replace function private.requeue_capture(p_activity_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.activities a where a.id = p_activity_id;
  if not found then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;
  if exists (select 1 from public.activities a where a.id = p_activity_id and a.trail is null and a.point_count > 0) then
    raise exception 'the raw trail of activity % is no longer stored', p_activity_id using errcode = '55000';
  end if;
  insert into private.capture_jobs (activity_id, ended_at)
  select a.id, a.ended_at from public.activities a where a.id = p_activity_id
  on conflict (activity_id) do update set attempts = 0, run_after = now(), lease_until = null, last_error_code = null;
  update public.activities a set status = 'pending' where a.id = p_activity_id;
end;
$$;

revoke all on function private.zone_area(uuid) from public, anon, authenticated;
revoke all on function private.strip_zones(uuid, extensions.geography, real[]) from public, anon, authenticated;
revoke all on function private.simplify_route(extensions.geography) from public, anon, authenticated;
revoke all on function private.clip_route(extensions.geography, extensions.geometry) from public, anon, authenticated;
revoke all on function private.prepare_activity() from public, anon, authenticated;
revoke all on function private.without_zones(uuid, extensions.geometry) from public, anon, authenticated;
revoke all on function private.raw_trail_corridor(uuid) from public, anon, authenticated;
revoke all on function private.raw_trail_loops(uuid) from public, anon, authenticated;
revoke all on function private.trail_corridor(uuid) from public, anon, authenticated;
revoke all on function private.trail_loops(uuid) from public, anon, authenticated;
revoke all on function private.try_lock_trail_regions(uuid) from public, anon, authenticated;
revoke all on function private.try_lock_capture_regions(uuid) from public, anon, authenticated;
revoke all on function private.requeue_capture(uuid) from public, anon, authenticated;

-- Adding a zone ---------------------------------------------------------------------------------------------------

-- Applies a new zone to what is already stored for its owner: fixes inside it leave the raw trails, the routes are
-- cut, and the owner's cells with their centre inside it are released (with the per-activity capture records for
-- those cells) and the territory around them rebuilt. Blocks on the capture worker's region locks (the worker only
-- try-locks, so it never waits on this), so no capture of the area runs halfway through.
create function private.apply_privacy_zone(p_zone_id uuid)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  zone public.privacy_zones;
  wcfg private.capture_worker_config;
  circle extensions.geometry;
  box extensions.geometry;
  zone_cells record;
  released_cxs integer[];
  released_cys integer[];
  tile_xs integer[];
  tile_ys integer[];
  rx integer;
  ry integer;
begin
  select * into strict zone from public.privacy_zones z where z.id = p_zone_id;
  select * into strict wcfg from private.capture_worker_config;
  circle := extensions.st_buffer(zone.center, zone.radius_m / cos(pi() / 64), 'quad_segs=16')::extensions.geometry;

  -- Same box rule as try_lock_trail_regions; a zone (<= 1 km radius) spans at most 4 regions of 5 km.
  box := extensions.st_expand(
           extensions.st_transform(circle, private.grid_srid()),
           private.grid_cell_size_m() + (select t.margin_m from private.territory_config t)
         );
  perform pg_catalog.pg_advisory_xact_lock_shared(private.capture_region_key(null, null));
  for rx in floor(extensions.st_xmin(box) / wcfg.region_size_m)::integer
          .. floor(extensions.st_xmax(box) / wcfg.region_size_m)::integer
  loop
    for ry in floor(extensions.st_ymin(box) / wcfg.region_size_m)::integer
            .. floor(extensions.st_ymax(box) / wcfg.region_size_m)::integer
    loop
      perform pg_catalog.pg_advisory_xact_lock(private.capture_region_key(rx, ry));
    end loop;
  end loop;

  update public.activities a
     set (trail, accuracies_m, point_count) =
           (select s.trail, s.accuracies_m, s.point_count
              from private.strip_zones(a.owner_id, a.trail, a.accuracies_m) s)
   where a.owner_id = zone.owner_id
     and a.trail is not null
     and extensions.st_dwithin(a.trail, zone.center, zone.radius_m, false);

  update public.activities a
     set route = private.clip_route(a.route, circle)
   where a.owner_id = zone.owner_id
     and a.route is not null
     and extensions.st_dwithin(a.route, zone.center, zone.radius_m, false);

  select coalesce(array_agg(c.cx), '{}') as cxs, coalesce(array_agg(c.cy), '{}') as cys
    into zone_cells
    from private.area_cells(circle) c;

  delete from private.activity_captures ac
   using unnest(zone_cells.cxs, zone_cells.cys) as zc (cx, cy), public.activities a
   where ac.cx = zc.cx and ac.cy = zc.cy and ac.activity_id = a.id and a.owner_id = zone.owner_id;

  with gone as (
    delete from public.cells c
     using unnest(zone_cells.cxs, zone_cells.cys) as zc (cx, cy)
     where c.cx = zc.cx and c.cy = zc.cy and c.owner_id = zone.owner_id
    returning c.cx, c.cy
  )
  select coalesce(array_agg(gone.cx), '{}'), coalesce(array_agg(gone.cy), '{}')
    into released_cxs, released_cys
    from gone;

  if cardinality(released_cxs) > 0 then
    select coalesce(array_agg(t.tx), '{}'), coalesce(array_agg(t.ty), '{}') into tile_xs, tile_ys
      from private.territory_tiles_near(released_cxs, released_cys) t;
    perform private.rebuild_territory_tiles(tile_xs, tile_ys);
  end if;
end;
$$;

revoke all on function private.apply_privacy_zone(uuid) from public, anon, authenticated;

-- Security definer, stated reason: the zone's cleanup rewrites activities, cells, capture records and territory, none
-- of which clients can write. It takes no user id and only ever adds a zone for auth.uid() and cleans up that
-- player's own data. Lives in the unexposed private schema; reached through public.add_privacy_zone.
create function private.add_privacy_zone(p_lat double precision, p_lng double precision, p_radius_m integer,
                                         p_label text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  cfg private.privacy_config;
  label text := nullif(btrim(p_label), '');
  zone_id uuid;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into strict cfg from private.privacy_config;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'zone centre out of range' using errcode = '22023';
  end if;
  if p_radius_m is null or p_radius_m not between cfg.zone_min_radius_m and cfg.zone_max_radius_m then
    raise exception 'zone radius out of range' using errcode = '22023';
  end if;
  if label is not null and char_length(label) > 40 then
    raise exception 'zone label too long' using errcode = '22023';
  end if;

  -- Serialises this player's zone changes and uploads (prepare_activity takes the same row in key share).
  perform 1 from public.profiles p where p.id = caller for update;
  if not found then
    raise exception 'no profile' using errcode = '42501';
  end if;
  if (select count(*) from public.privacy_zones z where z.owner_id = caller) >= cfg.max_zones_per_player then
    raise exception 'at most % privacy zones', cfg.max_zones_per_player using errcode = '23514';
  end if;

  insert into public.privacy_zones (owner_id, label, lat, lng, radius_m)
  values (caller, label, p_lat, p_lng, p_radius_m)
  returning id into zone_id;
  perform private.apply_privacy_zone(zone_id);
  return zone_id;
end;
$$;

comment on function private.add_privacy_zone(double precision, double precision, integer, text) is
  'Adds a privacy zone for the caller and applies it to their stored data. Only reachable through '
  'public.add_privacy_zone().';

revoke all on function private.add_privacy_zone(double precision, double precision, integer, text)
  from public, anon, authenticated;
grant execute on function private.add_privacy_zone(double precision, double precision, integer, text)
  to authenticated;

create function public.add_privacy_zone(lat double precision, lng double precision, radius_m integer,
                                        label text default null)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.add_privacy_zone(lat, lng, radius_m, label);
$$;

comment on function public.add_privacy_zone(double precision, double precision, integer, text) is
  'Adds a privacy zone (100-1000 m, max 5) for the signed-in player; fixes and territory inside it are removed.';

revoke all on function public.add_privacy_zone(double precision, double precision, integer, text)
  from public, anon, authenticated;
grant execute on function public.add_privacy_zone(double precision, double precision, integer, text)
  to authenticated;

-- Retention --------------------------------------------------------------------------------------------------------

-- Deletes raw trails (fixes, times, accuracies) older than the retention period whose capture is finished (no job
-- queued or running). The route and stored stats stay. Batched; returns how many trails were deleted.
create function private.expire_raw_trails(p_batch integer default 5000)
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  expired integer;
begin
  update public.activities a
     set trail = null, accuracies_m = null
   where a.id in (
           select o.id
             from public.activities o
            where o.trail is not null
              and o.ended_at < now() - make_interval(days => (select c.raw_trail_retention_days
                                                                 from private.privacy_config c))
              and not exists (select 1 from private.capture_jobs j where j.activity_id = o.id)
            order by o.ended_at
            limit p_batch
            for update skip locked
         );
  get diagnostics expired = row_count;
  return expired;
end;
$$;

revoke all on function private.expire_raw_trails(integer) from public, anon, authenticated;

select cron.schedule('expire-raw-trails', '17 * * * *', 'select private.expire_raw_trails()');

-- History reads the stored moving time and the route --------------------------------------------------------------

create or replace function public.my_activities(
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
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s, r.new_m2, r.taken_m2
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and (my_activities.before_started_at is null
          or (a.started_at, a.id) < (my_activities.before_started_at,
                                     coalesce(my_activities.before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
   order by a.started_at desc, a.id desc
   limit least(greatest(coalesce(my_activities.page_size, 30), 1), 100)
$$;

-- The trail column now carries the simplified route (null when none is stored: zones hid all of it).
create or replace function public.my_activity(activity_id uuid)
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
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s,
         r.covered_m2, r.new_m2, r.taken_m2, r.too_late_m2, r.loop_area_m2,
         extensions.st_asgeojson(a.route::extensions.geometry, 6)::json
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and a.id = my_activity.activity_id
$$;

comment on function public.my_activity(uuid) is
  'One of the caller''s activities with its simplified route (GeoJSON, no timestamps; null when none is stored) and '
  'capture breakdown. Owner-only.';

-- Export -----------------------------------------------------------------------------------------------------------

-- Everything stored about the caller, as one JSON document: profile, zones, activities (with the route, and the raw
-- fixes [lng, lat, time ms, accuracy m] while they are kept), capture results and owned cells. Security invoker: RLS
-- keeps every row the caller's own.
create function public.export_my_data()
returns json
language sql
stable
security invoker
set search_path = ''
as $$
  select json_build_object(
    'format', 'qabza-export-1',
    'exported_at', now(),
    'profile', (select json_build_object('display_name', p.display_name, 'created_at', p.created_at)
                  from public.profiles p where p.id = (select auth.uid())),
    'privacy_zones', coalesce((
      select json_agg(json_build_object('label', z.label, 'lat', z.lat, 'lng', z.lng, 'radius_m', z.radius_m,
                                        'created_at', z.created_at) order by z.created_at)
        from public.privacy_zones z where z.owner_id = (select auth.uid())), '[]'::json),
    'activities', coalesce((
      select json_agg(json_build_object(
               'id', a.id, 'type', a.type, 'status', a.status, 'started_at', a.started_at, 'ended_at', a.ended_at,
               'distance_m', a.distance_m, 'moving_s', a.moving_s, 'loop_area_m2', a.loop_area_m2,
               'uploaded_at', a.created_at,
               'capture', (select json_build_object('covered_m2', r.covered_m2, 'new_m2', r.new_m2,
                                                    'taken_m2', r.taken_m2, 'too_late_m2', r.too_late_m2,
                                                    'processed_at', r.processed_at)
                             from public.capture_results r where r.activity_id = a.id),
               'route', extensions.st_asgeojson(a.route::extensions.geometry, 6)::json,
               'raw_fixes', (
                 select json_agg(s.fixes order by s.seg)
                   from (
                     select d.seg, json_agg(json_build_array(round(extensions.st_x(d.geom)::numeric, 7),
                                                             round(extensions.st_y(d.geom)::numeric, 7),
                                                             extensions.st_m(d.geom)::bigint,
                                                             a.accuracies_m[d.ord::integer]) order by d.ord) as fixes
                       from (
                         select p.path[1] as seg, p.geom,
                                row_number() over (order by p.path[1], p.path[2]) as ord
                           from extensions.st_dumppoints(a.trail::extensions.geometry) p
                       ) d
                      group by d.seg
                   ) s
               )
             ) order by a.started_at)
        from public.activities a where a.owner_id = (select auth.uid())), '[]'::json),
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;

comment on function public.export_my_data() is
  'Everything stored about the signed-in player as one JSON document (owner-only through RLS).';

revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
grant execute on function private.grid_srid() to authenticated;
