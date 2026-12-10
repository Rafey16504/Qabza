-- Step 48: step count. The phone counts steps over an activity's running stretches (Android step counter, iOS
-- CMPedometer, both under the motion permission) and uploads the total; the server keeps it on the activity for the
-- history, the Progress totals and the export. A hint only: a missing, implausible or cycling count is stored as
-- null, never a failed upload. Step cadence also feeds the vehicle check, but on the phone: it only adds per-segment
-- motion hints (foot / vehicle) the server already understands, so the counts over time never leave the phone.

alter table public.activities
  add column steps integer check (steps between 1 and 200000);
comment on column public.activities.steps is
  'Steps the phone counted over the running stretches (step 48). Null for rides, imports, activities from before '
  'step 48 and phones without a step count.';

-- Security definer, stated reason: clients have no update grant on activities, and upload_activity runs as the
-- player. Takes no user id: it only touches the caller's own phone recording, once (steps still null), and drops a
-- count no one could walk (over 9 steps a second for the activity's whole span).
create function private.set_upload_steps(p_activity_id uuid, p_steps integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.activities a
     set steps = p_steps
   where a.id = p_activity_id
     and a.owner_id = (select auth.uid())
     and a.source = 'phone'
     and a.type <> 'cycle'
     and a.steps is null
     and p_steps between 1 and 200000
     and p_steps <= extract(epoch from (a.ended_at - a.started_at)) * 9
$$;

revoke all on function private.set_upload_steps(uuid, integer) from public, anon, authenticated;
grant execute on function private.set_upload_steps(uuid, integer) to authenticated;

-- upload_activity: step 56's signature plus steps ---------------------------------------------------------------------
drop function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text, text, text);

create function public.upload_activity(
  client_id uuid,
  activity_type public.activity_type,
  started_at_ms bigint,
  ended_at_ms bigint,
  points jsonb,
  motion jsonb default null,
  name text default null,
  note text default null,
  source public.activity_source default 'phone',
  source_app text default null,
  app_platform text default null,
  app_version text default null,
  steps integer default null
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_variable
declare
  stored record;
begin
  if not private.app_build_allowed(app_platform, app_version) then
    raise exception 'this app version is too old to upload: update Qabza' using errcode = 'QB426';
  end if;
  if coalesce(source, 'phone') = 'phone' then
    if source_app is not null then
      raise exception 'a phone recording has no source app' using errcode = '22023';
    end if;
    select * into stored
      from private.insert_activity(client_id, activity_type, started_at_ms, ended_at_ms, points, motion, name, note);
    perform private.set_upload_steps(stored.id, steps);
    return query select stored.id, stored.status, stored.distance_m;
  else
    -- Watch apps send no motion hints: the phone's motion sensor wasn't there.
    if motion is not null then
      raise exception 'imports carry no motion hints' using errcode = '22023';
    end if;
    if steps is not null then
      raise exception 'imports carry no step count' using errcode = '22023';
    end if;
    return query
      select * from private.import_activity(client_id, activity_type, started_at_ms, ended_at_ms, points, name, note,
                                            source, source_app);
  end if;
end;
$$;

comment on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text, text, text, integer) is
  'Uploads a finished activity for the signed-in player: a phone recording (with its step total), or a workout '
  'imported from a trusted app (refused with 23P01 when it overlaps one of the player''s activities, QB426 when the '
  'app build is under the minimum). Re-uploading a client_id returns the row.';

revoke all on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb, jsonb, text, text,
  public.activity_source, text, text, text, integer) to authenticated;

-- my_activity: plus steps ------------------------------------------------------------------------------------------
drop function public.my_activity(uuid);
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
  trail json,
  flags public.activity_flag[],
  name text,
  note text,
  steps integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s,
         r.covered_m2, r.new_m2, r.taken_m2, r.too_late_m2, r.loop_area_m2,
         extensions.st_asgeojson(a.route::extensions.geometry, 6)::json, a.flags, a.name, a.note, a.steps
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and a.id = my_activity.activity_id
$$;
comment on function public.my_activity(uuid) is
  'One of the caller''s activities with its simplified route (GeoJSON, no timestamps; null when none is stored), '
  'capture breakdown, anti-cheat flags, name, note and step count. Owner-only.';
revoke all on function public.my_activity(uuid) from public, anon;
grant execute on function public.my_activity(uuid) to authenticated;

-- my_stats: plus lifetime steps -----------------------------------------------------------------------------------
drop function public.my_stats();
create function public.my_stats()
returns table (area_held_m2 double precision, activity_count bigint, distance_m double precision, steps bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select (select count(*) from public.cells c where c.owner_id = (select auth.uid()))
           * private.grid_cell_size_m() ^ 2,
         count(a.id),
         coalesce(sum(a.distance_m), 0),
         coalesce(sum(a.steps), 0)
    from public.activities a
   where a.owner_id = (select auth.uid())
$$;
comment on function public.my_stats() is
  'The caller''s area held (own cells x cell area), activity count, total distance and total steps. Owner-only.';
revoke all on function public.my_stats() from public, anon;
grant execute on function public.my_stats() to authenticated;

-- Export: the feed step's document plus each activity's step count.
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
               'source', a.source, 'source_app', a.source_app,
               'started_at', a.started_at, 'ended_at', a.ended_at,
               'distance_m', a.distance_m, 'moving_s', a.moving_s, 'steps', a.steps, 'loop_area_m2', a.loop_area_m2,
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
    'friendships', coalesce((
      select json_agg(json_build_object(
               'player_id', case when f.requester_id = (select auth.uid()) then f.addressee_id else f.requester_id end,
               'you_asked', f.requester_id = (select auth.uid()), 'status', f.status,
               'created_at', f.created_at, 'accepted_at', f.accepted_at
             ) order by f.created_at)
        from public.friendships f where (select auth.uid()) in (f.requester_id, f.addressee_id)), '[]'::json),
    'notification_settings', (
      select json_build_object('territory_taken', s.territory_taken, 'capture_ready', s.capture_ready,
                               'progress', s.progress, 'updated_at', s.updated_at)
        from public.notification_settings s where s.owner_id = (select auth.uid())),
    'feed_settings', (
      select json_build_object('public', s.public, 'updated_at', s.updated_at)
        from public.feed_settings s where s.owner_id = (select auth.uid())),
    'notifications', coalesce((
      select json_agg(json_build_object(
               'kind', n.kind, 'created_at', n.created_at, 'read_at', n.read_at, 'area_m2', n.area_m2,
               'activity_id', case when n.kind = 'capture_ready' then n.activity_id end,
               'badge_id', n.badge_id, 'level', n.level, 'push_state', n.push_state
             ) order by n.id)
        from private.my_notification_rows() n), '[]'::json),
    'contests', private.export_contests(),
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
