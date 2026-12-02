-- UI rework R3: the Social tab's feed (owner's call, 2026-12-03). Players see recent activities of their friends and,
-- under "Everyone", of players who turned on "Show my activities in the public feed" (off until they choose). A feed
-- row is a name, picture path, activity type, the activity's own name, the day it ended, distance, moving time and
-- the land it claimed: never a route, place, cell, exact time, note or activity id (game-design.md §6, privacy).

-- Tuning --------------------------------------------------------------------------------------------------------------

create table private.feed_config (
  id boolean primary key default true check (id),
  -- Rows per page; the app pages with an offset up to max_offset (an hour-by-hour cursor would leak exact times).
  page_size integer not null check (page_size between 1 and 100),
  max_offset integer not null check (max_offset >= 0),
  -- Longest search text accepted (matched against player names and activity names).
  max_query_length integer not null check (max_query_length between 1 and 200)
);

comment on table private.feed_config is 'Feed page size, paging depth and search length (one row). UI rework R3.';

insert into private.feed_config (page_size, max_offset, max_query_length) values (30, 600, 60);

alter table private.feed_config enable row level security;
revoke all on table private.feed_config from public, anon, authenticated;

-- Opt-in --------------------------------------------------------------------------------------------------------------

-- Whether the player's activities show under "Everyone". No row = off (friends always see them). Written only through
-- set_feed_public.
create table public.feed_settings (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  public boolean not null default false,
  updated_at timestamptz not null default now()
);

comment on table public.feed_settings is 'Whether the player shows in the public feed (off until they choose).';

alter table public.feed_settings enable row level security;
revoke all on table public.feed_settings from public, anon, authenticated;
grant select on table public.feed_settings to authenticated;

create policy "feed_settings: owner can read"
  on public.feed_settings for select
  to authenticated
  using (owner_id = (select auth.uid()));

-- Security definer, stated reason: writes a table clients have no grants on. Acts on auth.uid() only.
create function private.set_feed_public(p_public boolean)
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
  if p_public is null then
    raise exception 'public needs a value' using errcode = '22023';
  end if;
  insert into public.feed_settings (owner_id, public) values ((select auth.uid()), p_public)
  on conflict (owner_id) do update set public = excluded.public, updated_at = now();
end;
$$;

revoke all on function private.set_feed_public(boolean) from public, anon, authenticated;
grant execute on function private.set_feed_public(boolean) to authenticated;

-- The feed ------------------------------------------------------------------------------------------------------------

-- Security definer, stated reason: reads other players' activities, names and capture results, which RLS hides.
-- Returns finished, unflagged activities only, newest first.
--   p_scope: 'friends' (the caller + accepted friends) | 'everyone' (those + players who opted in);
--   p_period: 'today' | 'week' (since Monday) | 'month' | 'all', in social_config.week_time_zone;
--   p_query: matched (case-insensitive, as plain text) against player names and activity names; null or '' = all.
create function private.feed(p_scope text, p_period text, p_query text default null, p_offset integer default 0)
returns table (entry_key text, display_name text, avatar_path text, is_me boolean, is_friend boolean,
               activity_type public.activity_type, activity_name text, ended_on date, distance_m double precision,
               moving_s integer, claimed_m2 double precision)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := (select auth.uid());
  cfg private.feed_config;
  tz text := (select c.week_time_zone from private.social_config c);
  since timestamptz;
  pattern text;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into cfg from private.feed_config;
  if p_scope is null or p_scope not in ('friends', 'everyone')
     or p_period is null or p_period not in ('today', 'week', 'month', 'all') then
    raise exception 'unknown feed' using errcode = '22023';
  end if;
  if p_offset is null or p_offset < 0 or p_offset > cfg.max_offset then
    raise exception 'offset out of range' using errcode = '22023';
  end if;
  if p_query is not null and char_length(p_query) > cfg.max_query_length then
    raise exception 'search too long' using errcode = '22023';
  end if;

  since := case p_period
    when 'today' then date_trunc('day', now() at time zone tz) at time zone tz
    when 'week' then private.week_start()
    when 'month' then date_trunc('month', now() at time zone tz) at time zone tz
    else '-infinity'::timestamptz
  end;
  -- Plain text, not a pattern: escape LIKE's wildcards and its escape character.
  pattern := case when nullif(btrim(p_query), '') is null then null
                  else '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%' end;

  return query
  with friends as (
    select f.id from private.friend_ids(me) f
  )
  select md5(a.id::text), p.display_name, private.avatar_path(a.owner_id), a.owner_id = me,
         a.owner_id in (select f.id from friends f), a.type, a.name, (a.ended_at at time zone tz)::date,
         a.distance_m, a.moving_s::integer, coalesce(r.new_m2 + r.taken_m2, 0)
    from public.activities a
    join public.profiles p on p.id = a.owner_id and p.display_name is not null
    left join public.capture_results r on r.activity_id = a.id
   where a.status = 'done'
     and cardinality(a.flags) = 0
     and a.ended_at >= since
     and (a.owner_id = me
          or a.owner_id in (select f.id from friends f)
          or (p_scope = 'everyone'
              and exists (select 1 from public.feed_settings s where s.owner_id = a.owner_id and s.public)))
     and (pattern is null or p.display_name ilike pattern or a.name ilike pattern)
   order by a.ended_at desc, a.id desc
   limit cfg.page_size offset p_offset;
end;
$$;

revoke all on function private.feed(text, text, text, integer) from public, anon, authenticated;
grant execute on function private.feed(text, text, text, integer) to authenticated;

-- Public RPCs (security invoker, thin) ------------------------------------------------------------------------------

create function public.feed(p_scope text, p_period text, p_query text default null, p_offset integer default 0)
returns table (entry_key text, display_name text, avatar_path text, is_me boolean, is_friend boolean,
               activity_type public.activity_type, activity_name text, ended_on date, distance_m double precision,
               moving_s integer, claimed_m2 double precision)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.feed(p_scope, p_period, p_query, p_offset) $$;

comment on function public.feed(text, text, text, integer) is
  'Recent finished activities of the caller, their friends and (everyone) players who opted in: names, type, '
  'day, distance, time and land claimed only.';

revoke all on function public.feed(text, text, text, integer) from public, anon;
grant execute on function public.feed(text, text, text, integer) to authenticated;

create function public.set_feed_public(p_public boolean)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$ select private.set_feed_public(p_public) $$;

comment on function public.set_feed_public(boolean) is 'Shows or hides the caller''s activities in the public feed.';

revoke all on function public.set_feed_public(boolean) from public, anon;
grant execute on function public.set_feed_public(boolean) to authenticated;

-- Export --------------------------------------------------------------------------------------------------------------

-- Step 28's body plus the feed setting.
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
