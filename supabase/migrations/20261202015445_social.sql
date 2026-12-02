-- Step 24: social, first slice (game-design.md §7 q7, decided by the owner): friends by invite code; two leaderboards
-- (area gained this week, area held now) for all players or just friends, optionally inside one place (a city or a
-- country, themselves ranked by their players' land); profile pictures readable by every signed-in player.
-- Deferred (not built): clubs, private games, shared routes. Place boundaries are rough boxes until v2 (§7 q7).

-- Tuning ------------------------------------------------------------------------------------------------------------

create table private.social_config (
  id boolean primary key default true check (id),
  -- Friends plus requests either way, per player.
  max_friendships integer not null check (max_friendships > 0),
  -- Player rows a leaderboard returns (the caller's own row is added when it is further down).
  leaderboard_size integer not null check (leaderboard_size between 1 and 200),
  -- The calendar the weekly board follows; a week starts on Monday 00:00 there.
  week_time_zone text not null
);

comment on table private.social_config is 'Friend limits, leaderboard size and the weekly calendar (one row). Step 24.';

insert into private.social_config (max_friendships, leaderboard_size, week_time_zone)
values (200, 50, 'Asia/Karachi');

alter table private.social_config enable row level security;
revoke all on table private.social_config from public, anon, authenticated;

-- Places ------------------------------------------------------------------------------------------------------------

-- Countries and cities for the leaderboard's place filter. For now each is a rough lng/lat box (owner's call: real
-- outlines come with v2). EPSG:6933 maps longitude to x and latitude to y independently, so a lng/lat box is exactly
-- a box of grid cells: min_cx..max_cx, min_cy..max_cy (cells whose centre is inside).
create table private.regions (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,40}$'),
  kind text not null check (kind in ('country', 'city')),
  parent_id text references private.regions (id),
  -- Shown to players; the app picks by language (places are data, not app strings).
  name_en text not null check (char_length(name_en) between 1 and 60),
  name_ur text not null check (char_length(name_ur) between 1 and 60),
  min_cx integer not null,
  min_cy integer not null,
  max_cx integer not null,
  max_cy integer not null,
  check (min_cx <= max_cx and min_cy <= max_cy),
  check ((kind = 'country') = (parent_id is null))
);

comment on table private.regions is
  'Leaderboard places (countries, cities) as grid-cell boxes. Rough boxes until real outlines (v2). Step 24.';

alter table private.regions enable row level security;
revoke all on table private.regions from public, anon, authenticated;

-- The grid cell column / row whose centre is the first at or after a longitude / latitude (degrees).
create function private.grid_x(p_lng double precision)
returns integer
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  select ceil(extensions.st_x(extensions.st_transform(extensions.st_setsrid(extensions.st_makepoint(p_lng, 0), 4326),
                                                      private.grid_srid())) / private.grid_cell_size_m() - 0.5)::integer
$$;

create function private.grid_y(p_lat double precision)
returns integer
language sql
immutable
parallel safe
security invoker
set search_path = ''
as $$
  select ceil(extensions.st_y(extensions.st_transform(extensions.st_setsrid(extensions.st_makepoint(0, p_lat), 4326),
                                                      private.grid_srid())) / private.grid_cell_size_m() - 0.5)::integer
$$;

revoke all on function private.grid_x(double precision) from public, anon, authenticated;
revoke all on function private.grid_y(double precision) from public, anon, authenticated;

-- (west, south, east, north) in degrees. Cities don't overlap each other; each lies inside its country's box.
insert into private.regions (id, kind, parent_id, name_en, name_ur, min_cx, min_cy, max_cx, max_cy)
select b.id, b.kind, b.parent_id, b.name_en, b.name_ur,
       private.grid_x(b.west), private.grid_y(b.south), private.grid_x(b.east) - 1, private.grid_y(b.north) - 1
  from (values
    ('pakistan', 'country', null, 'Pakistan', 'پاکستان', 60.87, 23.69, 77.84, 37.09),
    ('lahore', 'city', 'pakistan', 'Lahore', 'لاہور', 74.15, 31.30, 74.55, 31.70),
    ('karachi', 'city', 'pakistan', 'Karachi', 'کراچی', 66.85, 24.75, 67.40, 25.15),
    ('islamabad', 'city', 'pakistan', 'Islamabad', 'اسلام آباد', 72.80, 33.62, 73.25, 33.80),
    ('rawalpindi', 'city', 'pakistan', 'Rawalpindi', 'راولپنڈی', 72.95, 33.48, 73.20, 33.62),
    ('faisalabad', 'city', 'pakistan', 'Faisalabad', 'فیصل آباد', 72.95, 31.30, 73.25, 31.55),
    ('multan', 'city', 'pakistan', 'Multan', 'ملتان', 71.35, 30.10, 71.60, 30.30),
    ('peshawar', 'city', 'pakistan', 'Peshawar', 'پشاور', 71.40, 33.92, 71.65, 34.10),
    ('quetta', 'city', 'pakistan', 'Quetta', 'کوئٹہ', 66.90, 30.10, 67.10, 30.30),
    ('gujranwala', 'city', 'pakistan', 'Gujranwala', 'گوجرانوالہ', 74.10, 32.08, 74.30, 32.25),
    ('sialkot', 'city', 'pakistan', 'Sialkot', 'سیالکوٹ', 74.45, 32.45, 74.60, 32.55),
    ('hyderabad', 'city', 'pakistan', 'Hyderabad', 'حیدرآباد', 68.30, 25.30, 68.45, 25.45),
    ('sargodha', 'city', 'pakistan', 'Sargodha', 'سرگودھا', 72.60, 32.02, 72.75, 32.13)
  ) as b (id, kind, parent_id, name_en, name_ur, west, south, east, north)
 order by b.kind desc; -- the country first (its cities reference it)

-- Friend codes ------------------------------------------------------------------------------------------------------

-- One invite code per player, made the first time they open Friends. Private: a player can only be found through a
-- code they shared, so names never become searchable.
create table private.friend_codes (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

comment on table private.friend_codes is 'Each player''s friend invite code (8 chars, no 0/O/1/I/L). Step 24.';

alter table private.friend_codes enable row level security;
revoke all on table private.friend_codes from public, anon, authenticated;

-- Friendships -------------------------------------------------------------------------------------------------------

-- One row per pair: a request (pending) until the other player accepts. Either player can delete it (decline, cancel
-- or remove). Written only by request_friend / accept_friend.
create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id),
  check ((status = 'accepted') = (accepted_at is not null))
);

comment on table public.friendships is
  'Friend requests and friends (step 24). Readable and deletable by either player; written only by the friend RPCs.';

-- At most one row per pair, whoever asked.
create unique index friendships_pair_idx on public.friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee_idx on public.friendships (addressee_id);

alter table public.friendships enable row level security;
revoke all on table public.friendships from public, anon, authenticated;
grant select, delete on table public.friendships to authenticated;

create policy "friendships: either player can read"
  on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

create policy "friendships: either player can delete"
  on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

-- The caller's accepted friends (ids). Runs inside the definer functions below.
create function private.friend_ids(p_me uuid)
returns table (id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select case when f.requester_id = p_me then f.addressee_id else f.requester_id end
    from public.friendships f
   where f.status = 'accepted' and p_me in (f.requester_id, f.addressee_id)
$$;

revoke all on function private.friend_ids(uuid) from public, anon, authenticated;

-- Security definer, stated reason: codes live in a private table. Takes no user id: makes or reads auth.uid()'s code.
create function private.my_friend_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  random_bytes bytea;
  candidate text;
  result text;
  i integer;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select c.code into result from private.friend_codes c where c.owner_id = me;
  while result is null loop
    -- Bytes 0-5 and 10-15 of a v4 uuid are random (6-9 carry the version and variant bits).
    random_bytes := uuid_send(gen_random_uuid());
    candidate := '';
    foreach i in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
      candidate := candidate || substr(alphabet, 1 + get_byte(random_bytes, i) % length(alphabet), 1);
    end loop;
    insert into private.friend_codes (owner_id, code) values (me, candidate)
    on conflict do nothing
    returning code into result;
    if result is null then
      -- Our own other session won the race, or the code is someone else's: read ours, else try another code.
      select c.code into result from private.friend_codes c where c.owner_id = me;
    end if;
  end loop;
  return result;
end;
$$;

-- Security definer, stated reason: looks a code up in a private table and writes a row clients can't insert. Takes
-- no user id: the request is always from auth.uid(). Returns what happened instead of raising, so the app can say it.
create function private.request_friend(p_code text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  other uuid;
  existing public.friendships;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select c.owner_id into other from private.friend_codes c
   where c.code = upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
  if other is null or not exists (select 1 from public.profiles p where p.id = other and p.display_name is not null) then
    return 'not_found';
  end if;
  if other = me then
    return 'self';
  end if;

  select * into existing from public.friendships f
   where (f.requester_id = me and f.addressee_id = other) or (f.requester_id = other and f.addressee_id = me);
  if found then
    if existing.status = 'accepted' then
      return 'already_friends';
    elsif existing.requester_id = me then
      return 'already_sent';
    end if;
    -- They asked us first: entering their code accepts.
    update public.friendships f set status = 'accepted', accepted_at = now()
     where f.requester_id = other and f.addressee_id = me;
    return 'accepted';
  end if;

  if (select count(*) from public.friendships f where me in (f.requester_id, f.addressee_id))
     >= (select c.max_friendships from private.social_config c)
     or (select count(*) from public.friendships f where other in (f.requester_id, f.addressee_id))
     >= (select c.max_friendships from private.social_config c) then
    return 'too_many';
  end if;

  insert into public.friendships (requester_id, addressee_id) values (me, other)
  on conflict do nothing;
  return case when found then 'sent' else 'already_sent' end;
end;
$$;

-- Security definer, stated reason: clients have no update grant on friendships. Acts only on a request sent to
-- auth.uid(). True when a pending request was accepted.
create function private.accept_friend(p_requester uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.friendships f set status = 'accepted', accepted_at = now()
   where f.requester_id = p_requester and f.addressee_id = (select auth.uid()) and f.status = 'pending';
  return found;
end;
$$;

-- Avatars -----------------------------------------------------------------------------------------------------------

-- Owner's call: every signed-in player can see every picture (friends, leaderboards). Writes stay owner-only.
drop policy "avatars: owner can read" on storage.objects;
create policy "avatars: signed-in players can read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

-- A player's picture path, or null when they have none. Runs inside definer functions (storage.objects is RLS'd).
create function private.avatar_path(p_player uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select o.name from storage.objects o where o.bucket_id = 'avatars' and o.name = p_player::text || '/avatar.jpg'
$$;

revoke all on function private.avatar_path(uuid) from public, anon, authenticated;

-- Security definer, stated reason: names and pictures of the other players come from rows RLS hides. Returns the
-- caller's friends and requests both ways.
create function private.my_friends()
returns table (player_id uuid, display_name text, avatar_path text, state text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as id
  ), rows as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as other,
           case when f.status = 'accepted' then 'friend'
                when f.addressee_id = me.id then 'incoming'
                else 'outgoing' end as state,
           coalesce(f.accepted_at, f.created_at) as since
      from public.friendships f, me
     where me.id in (f.requester_id, f.addressee_id)
  )
  select r.other, p.display_name, private.avatar_path(r.other), r.state, r.since
    from rows r
    join public.profiles p on p.id = r.other and p.display_name is not null
   order by r.state, p.display_name, r.other
$$;

-- Leaderboards ------------------------------------------------------------------------------------------------------

-- Weekly boards read finished, unflagged activities that ended this week (Monday 00:00, social_config's time zone).
create index activities_ended_at_idx on public.activities (ended_at);

create function private.week_start()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select date_trunc('week', now() at time zone c.week_time_zone) at time zone c.week_time_zone
    from private.social_config c
$$;

revoke all on function private.week_start() from public, anon, authenticated;

-- The cells each player gained this week (new + taken: what capture_results counts as new_m2 + taken_m2), inside a
-- cell box. Flagged or failed activities earn nothing.
create function private.week_cells(p_min_cx integer, p_min_cy integer, p_max_cx integer, p_max_cy integer)
returns table (owner_id uuid, cells bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.owner_id, count(*)
    from public.activities a
    join public.capture_results r on r.activity_id = a.id and r.status = 'done'
    join private.activity_captures ac on ac.activity_id = a.id and ac.outcome in ('captured', 'taken')
   where a.ended_at >= private.week_start()
     and cardinality(a.flags) = 0
     and ac.cx between p_min_cx and p_max_cx
     and ac.cy between p_min_cy and p_max_cy
   group by a.owner_id
$$;

-- The cells each player holds now inside a cell box.
create function private.held_cells(p_min_cx integer, p_min_cy integer, p_max_cx integer, p_max_cy integer)
returns table (owner_id uuid, cells bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.owner_id, count(*)
    from public.cells c
   where c.cx between p_min_cx and p_max_cx and c.cy between p_min_cy and p_max_cy
   group by c.owner_id
$$;

revoke all on function private.week_cells(integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function private.held_cells(integer, integer, integer, integer) from public, anon, authenticated;

-- Security definer, stated reason: ranks other players' land and names, which RLS hides. Takes no user id (marks
-- auth.uid()'s row). Returns names, pictures and area totals only: no cells, places, activities or times.
--   p_board: 'week' (gained since Monday) | 'held' (held now); p_scope: 'all' | 'friends' (the caller + friends);
--   p_region: a place id from leaderboard_regions, or null for everywhere.
create function private.leaderboard(p_board text, p_scope text, p_region text default null)
returns table (place integer, rank integer, display_name text, avatar_path text, area_m2 double precision,
               is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := (select auth.uid());
  box private.regions;
  -- Everywhere: the whole integer grid.
  min_cx integer := -2147483648;
  min_cy integer := -2147483648;
  max_cx integer := 2147483647;
  max_cy integer := 2147483647;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_board is null or p_board not in ('week', 'held') or p_scope is null or p_scope not in ('all', 'friends') then
    raise exception 'unknown leaderboard' using errcode = '22023';
  end if;
  if p_region is not null then
    select * into box from private.regions g where g.id = p_region;
    if not found then
      raise exception 'unknown place' using errcode = '22023';
    end if;
    min_cx := box.min_cx; min_cy := box.min_cy; max_cx := box.max_cx; max_cy := box.max_cy;
  end if;

  return query
  with scores as (
    select s.owner_id, s.cells from private.week_cells(min_cx, min_cy, max_cx, max_cy) s where p_board = 'week'
    union all
    select s.owner_id, s.cells from private.held_cells(min_cx, min_cy, max_cx, max_cy) s where p_board = 'held'
  ), players as (
    select s.owner_id, s.cells, p.display_name
      from scores s
      join public.profiles p on p.id = s.owner_id and p.display_name is not null
     where s.cells > 0
       and (p_scope = 'all' or s.owner_id = me or s.owner_id in (select f.id from private.friend_ids(me) f))
  ), ranked as (
    select pl.*,
           (rank() over (order by pl.cells desc))::integer as rank,
           (row_number() over (order by pl.cells desc, pl.display_name, pl.owner_id))::integer as place
      from players pl
  )
  select r.place, r.rank, r.display_name, private.avatar_path(r.owner_id),
         r.cells * private.grid_cell_size_m() ^ 2, r.owner_id = me
    from ranked r
   where r.place <= (select c.leaderboard_size from private.social_config c) or r.owner_id = me
   order by r.place;
end;
$$;

-- Security definer, stated reason: totals other players' land, which RLS hides. Every place with its players' total
-- area on a board and how many players hold (or gained) land there; places ranked within their kind.
create function private.leaderboard_regions(p_board text)
returns table (region_id text, kind text, parent_id text, name_en text, name_ur text, rank integer,
               area_m2 double precision, players integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_board is null or p_board not in ('week', 'held') then
    raise exception 'unknown leaderboard' using errcode = '22023';
  end if;

  return query
  with totals as (
    select g.id, g.kind, g.parent_id, g.name_en, g.name_ur,
           coalesce(sum(s.cells), 0) as cells, count(s.owner_id) as players
      from private.regions g
      left join lateral (
        select w.owner_id, w.cells from private.week_cells(g.min_cx, g.min_cy, g.max_cx, g.max_cy) w
         where p_board = 'week'
        union all
        select h.owner_id, h.cells from private.held_cells(g.min_cx, g.min_cy, g.max_cx, g.max_cy) h
         where p_board = 'held'
      ) s on true
     group by g.id
  )
  select t.id, t.kind, t.parent_id, t.name_en, t.name_ur,
         (rank() over (partition by t.kind order by t.cells desc))::integer,
         t.cells * private.grid_cell_size_m() ^ 2, t.players::integer
    from totals t
   order by t.kind desc, t.cells desc, t.name_en;
end;
$$;

-- Public RPCs (security invoker, thin) ----------------------------------------------------------------------------

revoke all on function private.my_friend_code() from public, anon, authenticated;
revoke all on function private.request_friend(text) from public, anon, authenticated;
revoke all on function private.accept_friend(uuid) from public, anon, authenticated;
revoke all on function private.my_friends() from public, anon, authenticated;
revoke all on function private.leaderboard(text, text, text) from public, anon, authenticated;
revoke all on function private.leaderboard_regions(text) from public, anon, authenticated;
grant execute on function private.my_friend_code() to authenticated;
grant execute on function private.request_friend(text) to authenticated;
grant execute on function private.accept_friend(uuid) to authenticated;
grant execute on function private.my_friends() to authenticated;
grant execute on function private.leaderboard(text, text, text) to authenticated;
grant execute on function private.leaderboard_regions(text) to authenticated;

create function public.my_friend_code()
returns text
language sql
volatile
security invoker
set search_path = ''
as $$ select private.my_friend_code() $$;

comment on function public.my_friend_code() is 'The caller''s friend invite code (made on first use).';

create function public.request_friend(p_code text)
returns text
language sql
volatile
security invoker
set search_path = ''
as $$ select private.request_friend(p_code) $$;

comment on function public.request_friend(text) is
  'Sends a friend request to the code''s owner (or accepts theirs). Returns sent | accepted | already_sent | '
  'already_friends | not_found | self | too_many.';

create function public.accept_friend(p_requester uuid)
returns boolean
language sql
volatile
security invoker
set search_path = ''
as $$ select private.accept_friend(p_requester) $$;

comment on function public.accept_friend(uuid) is 'Accepts a friend request sent to the caller.';

create function public.my_friends()
returns table (player_id uuid, display_name text, avatar_path text, state text, since timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_friends() $$;

comment on function public.my_friends() is
  'The caller''s friends and friend requests (state friend | incoming | outgoing): names and pictures only.';

create function public.leaderboard(p_board text, p_scope text, p_region text default null)
returns table (place integer, rank integer, display_name text, avatar_path text, area_m2 double precision,
               is_me boolean)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.leaderboard(p_board, p_scope, p_region) $$;

comment on function public.leaderboard(text, text, text) is
  'Players ranked by area gained this week (week) or held now (held), all or friends, optionally in one place.';

create function public.leaderboard_regions(p_board text)
returns table (region_id text, kind text, parent_id text, name_en text, name_ur text, rank integer,
               area_m2 double precision, players integer)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.leaderboard_regions(p_board) $$;

comment on function public.leaderboard_regions(text) is
  'Countries and cities ranked by their players'' total area (week or held).';

revoke all on function public.my_friend_code() from public, anon;
revoke all on function public.request_friend(text) from public, anon;
revoke all on function public.accept_friend(uuid) from public, anon;
revoke all on function public.my_friends() from public, anon;
revoke all on function public.leaderboard(text, text, text) from public, anon;
revoke all on function public.leaderboard_regions(text) from public, anon;
grant execute on function public.my_friend_code() to authenticated;
grant execute on function public.request_friend(text) to authenticated;
grant execute on function public.accept_friend(uuid) to authenticated;
grant execute on function public.my_friends() to authenticated;
grant execute on function public.leaderboard(text, text, text) to authenticated;
grant execute on function public.leaderboard_regions(text) to authenticated;

-- Export ------------------------------------------------------------------------------------------------------------

-- Step 21's export plus the player's friendships (the other player's id, who asked, state, dates).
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
    'friendships', coalesce((
      select json_agg(json_build_object(
               'player_id', case when f.requester_id = (select auth.uid()) then f.addressee_id else f.requester_id end,
               'you_asked', f.requester_id = (select auth.uid()), 'status', f.status,
               'created_at', f.created_at, 'accepted_at', f.accepted_at
             ) order by f.created_at)
        from public.friendships f where (select auth.uid()) in (f.requester_id, f.addressee_id)), '[]'::json),
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
