-- Quiet hours become the player's choice (owner, 2026-12-11): off by default, for existing players too, so every push
-- goes out when it is due. A player who turns them on gets nothing between notification_config.quiet_start and quiet_end
-- (22:00–08:00 Pakistan time) except capture_ready; held pushes go out afterwards. "Territory taken" batching (at most 5 a
-- day, 1 hour apart) is unchanged.

alter table public.notification_settings add column quiet_hours boolean not null default false;
comment on column public.notification_settings.quiet_hours is
  'Hold pushes except capture_ready during quiet hours. Not a push type: on its own it sends nothing.';
comment on table public.notification_settings is
  'Push types the player turned on (all off until they choose) and whether quiet hours hold them.';

-- Its own RPC: set_notification_settings(3 booleans) stays as installed builds call it and never touches this column.
-- Security definer, stated reason: writes a table clients have no grants on. Acts on auth.uid() only.
create function private.set_quiet_hours(p_enabled boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_enabled is null then
    raise exception 'quiet hours need a value' using errcode = '22023';
  end if;
  insert into public.notification_settings (owner_id, quiet_hours)
  values ((select auth.uid()), p_enabled)
  on conflict (owner_id) do update set quiet_hours = excluded.quiet_hours, updated_at = now();
end;
$$;
revoke all on function private.set_quiet_hours(boolean) from public, anon;
grant execute on function private.set_quiet_hours(boolean) to authenticated;

create function public.set_quiet_hours(enabled boolean)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.set_quiet_hours(enabled);
$$;
comment on function public.set_quiet_hours(boolean) is 'Turns quiet hours on or off for the caller.';
revoke all on function public.set_quiet_hours(boolean) from public, anon;
grant execute on function public.set_quiet_hours(boolean) to authenticated;

-- As in migration 19, except that quiet hours hold a push only for a player who turned them on (`held`).
create or replace function private.due_pushes(p_now timestamptz default now())
returns table (
  owner_id uuid, kind public.notification_kind, notification_ids bigint[], title text, body text, data jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  with config as (
    select c.* from private.notification_config c
  ), pending as (
    select n.*, s.quiet_hours and private.quiet_now(p_now) as held
      from public.notifications n
      join public.notification_settings s on s.owner_id = n.owner_id
     where n.push_state = 'pending'
       and n.created_at > p_now - (select push_max_age from config)
       and private.push_type_on(s, n.kind)
       and exists (select 1 from public.push_tokens t where t.owner_id = n.owner_id)
  ), taken_ok as (
    select p.owner_id
      from pending p
     where p.kind = 'territory_taken' and not p.held
     group by p.owner_id
    having (select count(*) from private.push_log l
             where l.owner_id = p.owner_id and l.kind = 'territory_taken'
               and (l.sent_at at time zone (select time_zone from config))::date
                   = (p_now at time zone (select time_zone from config))::date)
             < (select taken_max_per_day from config)
       and coalesce((select max(l.sent_at) from private.push_log l
                      where l.owner_id = p.owner_id and l.kind = 'territory_taken'), '-infinity')
             <= p_now - (select taken_min_gap from config)
  ), taken_by as (
    select p.owner_id, a.owner_id as actor_id, sum(p.area_m2) as area_m2, max(p.id) as last_id
      from pending p
      join taken_ok k on k.owner_id = p.owner_id
      join public.activities a on a.id = p.activity_id
     where p.kind = 'territory_taken'
     group by p.owner_id, a.owner_id
  ), taken as (
    select tb.owner_id,
           (select array_agg(p.id order by p.id) from pending p
             where p.owner_id = tb.owner_id and p.kind = 'territory_taken') as ids,
           sum(tb.area_m2) as area_m2,
           count(*) as actors,
           (array_agg(tb.actor_id order by tb.area_m2 desc, tb.last_id desc))[1] as top_actor
      from taken_by tb
     group by tb.owner_id
  )
  select t.owner_id, 'territory_taken'::public.notification_kind, t.ids,
         'Your land was taken',
         case when t.actors = 1 then format('%s took %s of your land.', coalesce(pr.display_name, 'A player'),
                                            private.format_area(t.area_m2))
              when t.actors = 2 then format('%s and 1 other player took %s of your land.',
                                            coalesce(pr.display_name, 'A player'), private.format_area(t.area_m2))
              else format('%s and %s other players took %s of your land.', coalesce(pr.display_name, 'A player'),
                          t.actors - 1, private.format_area(t.area_m2)) end,
         jsonb_build_object('kind', 'territory_taken')
    from taken t
    left join public.profiles pr on pr.id = t.top_actor
  union all
  select p.owner_id, p.kind, array[p.id],
         case p.kind when 'capture_ready' then 'Capture ready'
                     when 'badge_earned' then 'New badge'
                     else format('Level %s', p.level) end,
         case p.kind when 'capture_ready' then
                       case when p.area_m2 > 0 then format('You claimed %s. Tap to see it.', private.format_area(p.area_m2))
                            else 'Your activity is processed. Tap to see what it earned.' end
                     when 'badge_earned' then 'You earned a badge. Tap to see it.'
                     else format('You reached level %s.', p.level) end,
         case when p.kind = 'capture_ready'
              then jsonb_build_object('kind', p.kind, 'activityId', p.activity_id)
              else jsonb_build_object('kind', p.kind) end
    from pending p
   where p.kind <> 'territory_taken'
     and (p.kind = 'capture_ready' or not p.held)
$$;

-- As in migration 35, plus the quiet hours choice.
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
                               'progress', s.progress, 'quiet_hours', s.quiet_hours,
                               'updated_at', s.updated_at)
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
