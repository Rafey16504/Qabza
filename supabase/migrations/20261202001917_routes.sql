-- Planned routes (step 21, game-design.md §2 and §5): a player draws a route on the map (straight legs, or legs snapped
-- to paths by Mapbox Directions on the phone), sees what it would capture, saves it and follows it while recording.
-- * public.routes is owner-only like trails: read through public.my_routes(), written only through
--   public.save_route() / public.rename_route(), deleted directly (RLS). Cascades on account deletion.
-- * Privacy zones cut routes like trails: a route is clipped to outside the owner's zones when saved, and adding a
--   zone clips (or deletes) the routes already saved.
-- * public.project_route_capture() runs the same corridor + loop maths capture uses on a planned line against today's
--   ownership and returns areas only (new / taken / already mine). It writes nothing.
-- The corridor and loop maths move into line functions (private.line_corridor / line_loops) that capture and the
-- projection share; capture results are unchanged.

-- Shared corridor + loop maths --------------------------------------------------------------------------------------

-- The corridor (4326 polygon) around one line: a geography buffer in metres.
create function private.line_corridor(p_line extensions.geometry, p_half_width_m double precision)
returns extensions.geometry
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  select extensions.st_buffer(p_line::extensions.geography, p_half_width_m)::extensions.geometry;
$$;

-- The areas one line encloses (4326 polygon, null when none): step 9's morphological closing. The line is buffered by
-- half the closing distance; every hole of that band is an enclosed area, grown back by the same distance.
create function private.line_loops(
  p_line extensions.geometry,
  p_close_distance_m double precision,
  p_min_loop_area_m2 double precision
)
returns extensions.geometry
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  with bands as (
    select (extensions.st_dump(
             extensions.st_buffer(p_line::extensions.geography, p_close_distance_m / 2)::extensions.geometry
           )).geom as g
  ), loops as (
    select extensions.st_buffer(
             extensions.st_makepolygon(extensions.st_interiorringn(bands.g, n))::extensions.geography,
             p_close_distance_m / 2
           )::extensions.geometry as g
      from bands, generate_series(1, extensions.st_numinteriorrings(bands.g)) n
  )
  select extensions.st_makevalid(extensions.st_union(loops.g))
    from loops
   where extensions.st_area(loops.g::extensions.geography) >= p_min_loop_area_m2;
$$;

revoke all on function private.line_corridor(extensions.geometry, double precision) from public, anon, authenticated;
revoke all on function private.line_loops(extensions.geometry, double precision, double precision)
  from public, anon, authenticated;

-- Same results as the step 8/9 bodies: each cleaned piece through the line functions, unioned.
create or replace function private.raw_trail_corridor(p_activity_id uuid)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select extensions.st_makevalid(extensions.st_union(private.line_corridor(t.geom, c.corridor_half_width_m)))
    from private.clean_trail(p_activity_id) t
    cross join public.activities a
    join private.capture_config c on c.activity_type = a.type
   where a.id = p_activity_id;
$$;

create or replace function private.raw_trail_loops(p_activity_id uuid)
returns extensions.geometry
language sql
stable
security invoker
set search_path = ''
as $$
  select extensions.st_makevalid(extensions.st_union(
           private.line_loops(t.geom, c.loop_close_distance_m, c.min_loop_area_m2)
         ))
    from private.clean_trail(p_activity_id) t
    cross join public.activities a
    join private.capture_config c on c.activity_type = a.type
   where a.id = p_activity_id;
$$;

-- Config ------------------------------------------------------------------------------------------------------------

create table private.route_config (
  id boolean primary key default true check (id),
  -- A drawn line with more points is refused (snapped legs bring many points; 5,000 is ~50 km of snapped path).
  max_points integer not null check (max_points >= 2),
  -- Longer routes are refused: bounds the cost of a projection (a 10 km corridor takes ~0.3 s to grid).
  max_length_m double precision not null check (max_length_m > 0),
  max_routes_per_player integer not null check (max_routes_per_player >= 1)
);

comment on table private.route_config is 'Limits on planned routes (size, length, how many a player keeps).';

insert into private.route_config (max_points, max_length_m, max_routes_per_player) values (5000, 50000, 200);

alter table private.route_config enable row level security;
revoke all on table private.route_config from public, anon, authenticated;

-- A drawn line from the app ([[lng, lat], ...]) as a 4326 LineString, repeated points removed. Raises 22023 on
-- anything malformed, too long or with too many points.
create function private.route_line(p_path jsonb)
returns extensions.geometry
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  cfg private.route_config;
  line extensions.geometry;
begin
  select * into strict cfg from private.route_config;
  if p_path is null or jsonb_typeof(p_path) <> 'array'
     or jsonb_array_length(p_path) not between 2 and cfg.max_points then
    raise exception 'a route is 2 to % points', cfg.max_points using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_path) e
     where jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 2
        or jsonb_typeof(e -> 0) <> 'number' or jsonb_typeof(e -> 1) <> 'number'
        or (e ->> 0)::double precision not between -180 and 180
        or (e ->> 1)::double precision not between -90 and 90
  ) then
    raise exception 'a route point is [lng, lat]' using errcode = '22023';
  end if;
  select extensions.st_removerepeatedpoints(extensions.st_setsrid(extensions.st_makeline(
           extensions.st_makepoint((e ->> 0)::double precision, (e ->> 1)::double precision) order by n
         ), 4326))
    into line
    from jsonb_array_elements(p_path) with ordinality as p(e, n);
  -- A line of one repeated point keeps two points (a LineString can't have fewer) but has no length.
  if extensions.st_length(line::extensions.geography) = 0 then
    raise exception 'a route needs two different points' using errcode = '22023';
  end if;
  if extensions.st_length(line::extensions.geography) > cfg.max_length_m then
    raise exception 'a route is at most % m', cfg.max_length_m using errcode = '22023';
  end if;
  return line;
end;
$$;

revoke all on function private.route_line(jsonb) from public, anon, authenticated;

-- Whether a line encloses any area under the walk closing distance (the "Loop closed" badge).
create function private.route_loop_closed(p_path extensions.geography)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.line_loops(p_path::extensions.geometry, c.loop_close_distance_m, c.min_loop_area_m2) is not null
    from private.capture_config c
   where c.activity_type = 'walk';
$$;

revoke all on function private.route_loop_closed(extensions.geography) from public, anon, authenticated;

-- Routes ------------------------------------------------------------------------------------------------------------

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  -- Picks the snapping profile (walking / cycling) and the corridor width of the projection.
  activity_type public.activity_type not null,
  -- Whether the legs were snapped to paths when drawn (shown on the route, nothing else depends on it).
  snapped boolean not null,
  -- The planned line, owner's privacy zones cut out (so it may be several pieces). 2D, no times.
  path extensions.geography(MultiLineString, 4326) not null,
  distance_m double precision not null check (distance_m >= 0),
  loop_closed boolean not null,
  created_at timestamptz not null default now()
);

comment on table public.routes is
  'A player''s planned routes. Owner-only; written through public.save_route / rename_route, read through '
  'public.my_routes. Privacy zones are cut out.';

create index routes_owner_created_idx on public.routes (owner_id, created_at desc, id);

alter table public.routes enable row level security;

-- Reads go through my_routes (path as GeoJSON) but RLS still decides the rows; no client insert or update.
revoke all on table public.routes from anon, authenticated;
grant select (id, owner_id, name, activity_type, snapped, path, distance_m, loop_closed, created_at), delete
  on table public.routes to authenticated;

create policy "routes: owner can read"
  on public.routes for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "routes: owner can delete"
  on public.routes for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- Every new route loses the parts inside its owner's zones (like prepare_activity: the profile row is held in key
-- share first, so a zone being added at the same moment is seen) and gets its distance and loop flag from what's left.
create function private.prepare_route()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.profiles p where p.id = new.owner_id for key share;
  new.path := private.clip_route(new.path, private.zone_area(new.owner_id));
  if new.path is null then
    raise exception 'the route is inside your privacy zones' using errcode = '22023', hint = 'privacy_zones';
  end if;
  new.distance_m := extensions.st_length(new.path);
  new.loop_closed := private.route_loop_closed(new.path);
  return new;
end;
$$;

create trigger routes_prepare
  before insert on public.routes
  for each row execute function private.prepare_route();

-- A new zone cuts the owner's saved routes too; a route left with nothing is deleted. Runs inside add_privacy_zone,
-- which holds the owner's profile row, so no route can be saved past the new zone meanwhile.
create function private.clip_routes_to_zones()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  zones extensions.geometry := private.zone_area(new.owner_id);
begin
  delete from public.routes r
   where r.owner_id = new.owner_id
     and private.clip_route(r.path, zones) is null;
  update public.routes r
     set path = c.path,
         distance_m = extensions.st_length(c.path),
         loop_closed = private.route_loop_closed(c.path)
    from (select r2.id, private.clip_route(r2.path, zones) as path
            from public.routes r2
           where r2.owner_id = new.owner_id
             and extensions.st_dwithin(r2.path, new.center, new.radius_m / cos(pi() / 64), false)) c
   where r.id = c.id;
  return null;
end;
$$;

create trigger privacy_zones_clip_routes
  after insert on public.privacy_zones
  for each row execute function private.clip_routes_to_zones();

-- Save, rename, list ------------------------------------------------------------------------------------------------

-- Security definer because clients have no insert grant on routes (distance, loop flag and zone cutting are the
-- server's); it inserts only for the caller, within the per-player limit.
create function private.save_route(p_name text, p_activity_type public.activity_type, p_snapped boolean, p_path jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  clean_name text := nullif(btrim(p_name), '');
  line extensions.geometry;
  route_id uuid;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if clean_name is null or char_length(clean_name) > 80 then
    raise exception 'a name is 1 to 80 characters' using errcode = '22023';
  end if;
  if p_activity_type is null or p_snapped is null then
    raise exception 'activity type and snapped are required' using errcode = '22023';
  end if;
  line := private.route_line(p_path);
  -- Serialises the limit check per player (zone adds hold the same row for update).
  perform 1 from public.profiles p where p.id = caller for no key update;
  if not found then
    raise exception 'no profile' using errcode = '42501';
  end if;
  if (select count(*) from public.routes r where r.owner_id = caller)
     >= (select c.max_routes_per_player from private.route_config c) then
    raise exception 'too many routes' using errcode = '23514';
  end if;
  insert into public.routes (owner_id, name, activity_type, snapped, path, distance_m, loop_closed)
  values (caller, clean_name, p_activity_type, p_snapped,
          extensions.st_multi(line)::extensions.geography, 0, false)
  returning id into route_id;
  return route_id;
end;
$$;

revoke all on function private.save_route(text, public.activity_type, boolean, jsonb) from public, anon;
grant execute on function private.save_route(text, public.activity_type, boolean, jsonb) to authenticated;

create function public.save_route(name text, activity_type public.activity_type, snapped boolean, path jsonb)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.save_route(name, activity_type, snapped, path);
$$;

comment on function public.save_route(text, public.activity_type, boolean, jsonb) is
  'Saves a planned route ([[lng, lat], ...]) for the caller, privacy zones cut out. Returns its id.';

revoke all on function public.save_route(text, public.activity_type, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.save_route(text, public.activity_type, boolean, jsonb) to authenticated;

-- Same shape as rename_activity: no client update grant, so the name is the only thing a player can change.
create function private.rename_route(p_route_id uuid, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  clean_name text := nullif(btrim(p_name), '');
  stored text;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if clean_name is null or char_length(clean_name) > 80 then
    raise exception 'a name is 1 to 80 characters' using errcode = '22023';
  end if;
  update public.routes r set name = clean_name
   where r.id = p_route_id and r.owner_id = caller
  returning r.name into stored;
  if not found then
    raise exception 'route not found' using errcode = 'P0002';
  end if;
  return stored;
end;
$$;

revoke all on function private.rename_route(uuid, text) from public, anon;
grant execute on function private.rename_route(uuid, text) to authenticated;

create function public.rename_route(route_id uuid, new_name text)
returns text
language sql
security invoker
set search_path = ''
as $$
  select private.rename_route(route_id, new_name);
$$;

comment on function public.rename_route(uuid, text) is
  'Renames one of the caller''s routes (trimmed, 1-80 characters) and returns the stored name.';

revoke all on function public.rename_route(uuid, text) from public, anon, authenticated;
grant execute on function public.rename_route(uuid, text) to authenticated;

-- The caller's routes, newest first, the path as GeoJSON (at most max_routes_per_player rows, so no paging).
create function public.my_routes()
returns table (
  id uuid,
  name text,
  activity_type public.activity_type,
  snapped boolean,
  distance_m double precision,
  loop_closed boolean,
  created_at timestamptz,
  path json
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.name, r.activity_type, r.snapped, r.distance_m, r.loop_closed, r.created_at,
         extensions.st_asgeojson(r.path::extensions.geometry, 6)::json
    from public.routes r
   where r.owner_id = (select auth.uid())
   order by r.created_at desc, r.id;
$$;

comment on function public.my_routes() is 'The caller''s planned routes, newest first, with the path as GeoJSON.';

revoke all on function public.my_routes() from public, anon;
grant execute on function public.my_routes() to authenticated;

-- Projected capture -------------------------------------------------------------------------------------------------

-- What a planned line would capture if walked (or run, cycled) now: the corridor plus enclosed loops of that type,
-- the caller's zones cut out, split by today's owners. "taken" counts other players' cells (a new activity is always
-- the newer claim). Security definer to read everyone's cells; it returns areas only and writes nothing.
create function private.project_route_capture(p_path jsonb, p_activity_type public.activity_type)
returns table (
  distance_m double precision,
  covered_m2 double precision,
  new_m2 double precision,
  taken_m2 double precision,
  mine_m2 double precision,
  loop_area_m2 double precision,
  loop_closed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  cfg private.capture_config;
  line extensions.geometry;
  zones extensions.geometry;
  corridor extensions.geometry;
  loops extensions.geometry;
  earned_loops extensions.geometry;
  area extensions.geometry;
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  line := private.route_line(p_path);
  select * into strict cfg from private.capture_config c where c.activity_type = coalesce(p_activity_type, 'walk');
  zones := private.zone_area(caller);
  corridor := private.line_corridor(line, cfg.corridor_half_width_m);
  loops := private.line_loops(line, cfg.loop_close_distance_m, cfg.min_loop_area_m2);
  area := extensions.st_makevalid(case when loops is null then corridor else extensions.st_union(corridor, loops) end);
  earned_loops := loops;
  if zones is not null then
    area := extensions.st_makevalid(extensions.st_difference(area, zones));
    if loops is not null then
      earned_loops := extensions.st_makevalid(extensions.st_difference(loops, zones));
    end if;
  end if;

  return query
    with covered as (
      select c.owner_id
        from private.area_cells(area) ac
        left join public.cells c on c.cx = ac.cx and c.cy = ac.cy
    )
    select extensions.st_length(line::extensions.geography),
           count(*) * cell_m2,
           count(*) filter (where cv.owner_id is null) * cell_m2,
           count(*) filter (where cv.owner_id <> caller) * cell_m2,
           count(*) filter (where cv.owner_id = caller) * cell_m2,
           coalesce(extensions.st_area(earned_loops::extensions.geography), 0),
           loops is not null
      from covered cv;
end;
$$;

revoke all on function private.project_route_capture(jsonb, public.activity_type) from public, anon;
grant execute on function private.project_route_capture(jsonb, public.activity_type) to authenticated;

create function public.project_route_capture(path jsonb, activity_type public.activity_type default 'walk')
returns table (
  distance_m double precision,
  covered_m2 double precision,
  new_m2 double precision,
  taken_m2 double precision,
  mine_m2 double precision,
  loop_area_m2 double precision,
  loop_closed boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.project_route_capture(path, activity_type);
$$;

comment on function public.project_route_capture(jsonb, public.activity_type) is
  'Projected capture of a planned line ([[lng, lat], ...]) against today''s ownership: new / taken / already mine '
  'areas (m²), loop area and whether it closes a loop. Writes nothing.';

revoke all on function public.project_route_capture(jsonb, public.activity_type) from public, anon, authenticated;
grant execute on function public.project_route_capture(jsonb, public.activity_type) to authenticated;

-- Export ------------------------------------------------------------------------------------------------------------

-- Step 19's export plus the player's routes.
create or replace function public.export_my_data()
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
               'id', a.id, 'type', a.type, 'name', a.name, 'note', a.note, 'status', a.status,
               'started_at', a.started_at, 'ended_at', a.ended_at,
               'distance_m', a.distance_m, 'moving_s', a.moving_s, 'loop_area_m2', a.loop_area_m2,
               'uploaded_at', a.created_at, 'flags', a.flags,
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
    'routes', coalesce((
      select json_agg(json_build_object(
               'id', r.id, 'name', r.name, 'activity_type', r.activity_type, 'snapped', r.snapped,
               'distance_m', r.distance_m, 'loop_closed', r.loop_closed, 'created_at', r.created_at,
               'path', extensions.st_asgeojson(r.path::extensions.geometry, 6)::json
             ) order by r.created_at)
        from public.routes r where r.owner_id = (select auth.uid())), '[]'::json),
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
