-- Step 25: seasons, competitions, badges and territory skins (game-design.md §3 Seasons, §7 q12, decided by the owner).
--   * Rewards are non-cash only: badges and cosmetic territory skins. Free to take part, nothing to buy or enter.
--   * A season is a calendar month (Pakistan time); its board is land gained in it (new + taken), like the weekly
--     board. Nothing resets: the map and XP carry on. The top players of each finished season earn a badge.
--   * Competitions are automatic: every city has a weekly one (land gained there Monday to Sunday). The podium of each
--     finished week earns a badge. Everyone with land gained counts (no joining).
--   * Skins are fill patterns unlocked by badges and shown to everyone on the owner's land. The mine / others colour
--     and outline difference stays untouched (the app draws the pattern under the outlines).

-- Tuning ------------------------------------------------------------------------------------------------------------

create table private.season_config (
  id boolean primary key default true check (id),
  -- Players ranked this high or better in a finished season earn the season badge (ties included).
  season_top_size integer not null check (season_top_size between 1 and 100),
  -- The same for a city's weekly competition.
  competition_podium_size integer not null check (competition_podium_size between 1 and 20),
  -- Results are recorded this long after a season or week ends, so activities that ended inside it but were
  -- uploaded a little later still count.
  results_grace interval not null check (results_grace between interval '0' and interval '7 days')
);

comment on table private.season_config is 'Season and competition badge cut-offs and the results delay (one row). Step 25.';

insert into private.season_config (season_top_size, competition_podium_size, results_grace)
values (10, 3, interval '1 day');

alter table private.season_config enable row level security;
revoke all on table private.season_config from public, anon, authenticated;

-- Calendar ----------------------------------------------------------------------------------------------------------

-- Moves a time by a calendar interval in the board time zone (social_config.week_time_zone), so "a month later" is the
-- same local wall-clock time.
create function private.calendar_shift(p_at timestamptz, p_by interval)
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select ((p_at at time zone c.week_time_zone) + p_by) at time zone c.week_time_zone from private.social_config c
$$;

-- The start of the season (calendar month, board time zone) that contains p_at.
create function private.season_start(p_at timestamptz)
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select date_trunc('month', p_at at time zone c.week_time_zone) at time zone c.week_time_zone
    from private.social_config c
$$;

revoke all on function private.calendar_shift(timestamptz, interval) from public, anon, authenticated;
revoke all on function private.season_start(timestamptz) from public, anon, authenticated;

-- Boards ------------------------------------------------------------------------------------------------------------

-- The cells each player gained (new + taken) from activities that ended in [p_from, p_to), inside a cell box.
-- Flagged or failed activities earn nothing. The week, season and competition boards all read this.
create function private.gained_cells(p_from timestamptz, p_to timestamptz,
                                     p_min_cx integer, p_min_cy integer, p_max_cx integer, p_max_cy integer)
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
   where a.ended_at >= p_from and a.ended_at < p_to
     and cardinality(a.flags) = 0
     and ac.cx between p_min_cx and p_max_cx
     and ac.cy between p_min_cy and p_max_cy
   group by a.owner_id
$$;

create or replace function private.week_cells(p_min_cx integer, p_min_cy integer, p_max_cx integer, p_max_cy integer)
returns table (owner_id uuid, cells bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.owner_id, g.cells
    from private.gained_cells(private.week_start(), 'infinity', p_min_cx, p_min_cy, p_max_cx, p_max_cy) g
$$;

-- One board's scores inside a cell box: 'week' (gained since Monday), 'season' (gained this month), 'held' (now).
create function private.board_cells(p_board text, p_min_cx integer, p_min_cy integer, p_max_cx integer,
                                    p_max_cy integer)
returns table (owner_id uuid, cells bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select w.owner_id, w.cells from private.week_cells(p_min_cx, p_min_cy, p_max_cx, p_max_cy) w where p_board = 'week'
  union all
  select s.owner_id, s.cells
    from private.gained_cells(private.season_start(now()), 'infinity', p_min_cx, p_min_cy, p_max_cx, p_max_cy) s
   where p_board = 'season'
  union all
  select h.owner_id, h.cells from private.held_cells(p_min_cx, p_min_cy, p_max_cx, p_max_cy) h where p_board = 'held'
$$;

revoke all on function private.gained_cells(timestamptz, timestamptz, integer, integer, integer, integer)
  from public, anon, authenticated;
revoke all on function private.board_cells(text, integer, integer, integer, integer) from public, anon, authenticated;

-- Step 24's leaderboards plus the 'season' board (same body, scores through board_cells).
create or replace function private.leaderboard(p_board text, p_scope text, p_region text default null)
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
  if p_board is null or p_board not in ('week', 'season', 'held')
     or p_scope is null or p_scope not in ('all', 'friends') then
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
  with players as (
    select s.owner_id, s.cells, p.display_name
      from private.board_cells(p_board, min_cx, min_cy, max_cx, max_cy) s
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

create or replace function private.leaderboard_regions(p_board text)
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
  if p_board is null or p_board not in ('week', 'season', 'held') then
    raise exception 'unknown leaderboard' using errcode = '22023';
  end if;

  return query
  with totals as (
    select g.id, g.kind, g.parent_id, g.name_en, g.name_ur,
           coalesce(sum(s.cells), 0) as cells, count(s.owner_id) as players
      from private.regions g
      left join lateral private.board_cells(p_board, g.min_cx, g.min_cy, g.max_cx, g.max_cy) s on true
     group by g.id
  )
  select t.id, t.kind, t.parent_id, t.name_en, t.name_ur,
         (rank() over (partition by t.kind order by t.cells desc))::integer,
         t.cells * private.grid_cell_size_m() ^ 2, t.players::integer
    from totals t
   order by t.kind desc, t.cells desc, t.name_en;
end;
$$;

comment on function public.leaderboard(text, text, text) is
  'Players ranked by area gained this week (week), this season (season) or held now (held), all or friends, '
  'optionally in one place.';
comment on function public.leaderboard_regions(text) is
  'Countries and cities ranked by their players'' total area (week, season or held).';

-- Results -----------------------------------------------------------------------------------------------------------

-- Who placed in each finished season (top season_top_size, everywhere) and each finished city week (podium). Written
-- once per season / week by private.finalize_contests, after results_grace; badges read them. Deleted with the player.
create table private.season_results (
  starts_at timestamptz not null,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  rank integer not null check (rank > 0),
  area_m2 double precision not null check (area_m2 > 0),
  primary key (starts_at, owner_id)
);

create table private.competition_results (
  starts_at timestamptz not null,
  region_id text not null references private.regions (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  rank integer not null check (rank > 0),
  area_m2 double precision not null check (area_m2 > 0),
  primary key (starts_at, region_id, owner_id)
);

create index season_results_owner_idx on private.season_results (owner_id);
create index competition_results_owner_idx on private.competition_results (owner_id);

-- One row per finished season / week whose results are recorded, so each is recorded exactly once.
create table private.finalized_contests (
  contest text not null check (contest in ('season', 'city_week')),
  starts_at timestamptz not null,
  finalized_at timestamptz not null default now(),
  primary key (contest, starts_at)
);

comment on table private.season_results is 'Top players of each finished season (calendar month). Step 25.';
comment on table private.competition_results is 'Podium of each finished weekly city competition. Step 25.';
comment on table private.finalized_contests is 'Seasons and weeks whose results are recorded. Step 25.';

alter table private.season_results enable row level security;
alter table private.competition_results enable row level security;
alter table private.finalized_contests enable row level security;
revoke all on table private.season_results from public, anon, authenticated;
revoke all on table private.competition_results from public, anon, authenticated;
revoke all on table private.finalized_contests from public, anon, authenticated;

-- Records the results of the last few finished seasons and weeks that are past their grace period and not recorded
-- yet (so a missed cron run catches up). Idempotent. p_now is for tests.
create function private.finalize_contests(p_now timestamptz default now())
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  cfg private.season_config;
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
  from_at timestamptz;
  to_at timestamptz;
  recorded integer := 0;
  i integer;
begin
  select * into strict cfg from private.season_config;

  for i in 1 .. 2 loop
    from_at := private.season_start(private.calendar_shift(private.season_start(p_now), make_interval(months => -i)));
    to_at := private.calendar_shift(from_at, interval '1 month');
    continue when to_at + cfg.results_grace > p_now;
    insert into private.finalized_contests (contest, starts_at) values ('season', from_at) on conflict do nothing;
    continue when not found;
    insert into private.season_results (starts_at, owner_id, rank, area_m2)
    select from_at, s.owner_id, s.rank, s.cells * cell_m2
      from (
        select g.owner_id, g.cells, (rank() over (order by g.cells desc))::integer as rank
          from private.gained_cells(from_at, to_at, -2147483648, -2147483648, 2147483647, 2147483647) g
          join public.profiles p on p.id = g.owner_id and p.display_name is not null
         where g.cells > 0
      ) s
     where s.rank <= cfg.season_top_size;
    recorded := recorded + 1;
  end loop;

  for i in 1 .. 4 loop
    from_at := private.calendar_shift(
      (select date_trunc('week', p_now at time zone c.week_time_zone) at time zone c.week_time_zone
         from private.social_config c),
      make_interval(weeks => -i));
    to_at := private.calendar_shift(from_at, interval '7 days');
    continue when to_at + cfg.results_grace > p_now;
    insert into private.finalized_contests (contest, starts_at) values ('city_week', from_at) on conflict do nothing;
    continue when not found;
    insert into private.competition_results (starts_at, region_id, owner_id, rank, area_m2)
    select from_at, r.id, s.owner_id, s.rank, s.cells * cell_m2
      from private.regions r
      cross join lateral (
        select g.owner_id, g.cells, (rank() over (order by g.cells desc))::integer as rank
          from private.gained_cells(from_at, to_at, r.min_cx, r.min_cy, r.max_cx, r.max_cy) g
          join public.profiles p on p.id = g.owner_id and p.display_name is not null
         where g.cells > 0
      ) s
     where r.kind = 'city' and s.rank <= cfg.competition_podium_size;
    recorded := recorded + 1;
  end loop;

  return recorded;
end;
$$;

revoke all on function private.finalize_contests(timestamptz) from public, anon, authenticated;

select cron.schedule('finalize-contests', '23 * * * *', 'select private.finalize_contests()');

-- Competitions list -------------------------------------------------------------------------------------------------

-- Security definer, stated reason: ranks other players' land and names, which RLS hides. Takes no user id (auth.uid()
-- only marks the caller's own rank). The running season first, then every city's weekly competition: window, how many
-- players, the leader's name and area, and the caller's rank and area. No cells, activities or other players' ids.
create function private.competitions()
returns table (kind text, region_id text, name_en text, name_ur text, starts_at timestamptz, ends_at timestamptz,
               players integer, leader_name text, leader_area_m2 double precision, my_rank integer,
               my_area_m2 double precision)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := (select auth.uid());
  season_from timestamptz := private.season_start(now());
  week_from timestamptz := private.week_start();
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  return query
  with contests as (
    select 'season'::text as kind, null::text as region_id, null::text as name_en, null::text as name_ur,
           season_from as starts_at, private.calendar_shift(season_from, interval '1 month') as ends_at,
           -2147483648 as min_cx, -2147483648 as min_cy, 2147483647 as max_cx, 2147483647 as max_cy, 0 as sort
    union all
    select 'city_week', g.id, g.name_en, g.name_ur, week_from, private.calendar_shift(week_from, interval '7 days'),
           g.min_cx, g.min_cy, g.max_cx, g.max_cy, 1
      from private.regions g
     where g.kind = 'city'
  )
  select c.kind, c.region_id, c.name_en, c.name_ur, c.starts_at, c.ends_at,
         s.players, s.leader_name, s.leader_cells * cell_m2, s.my_rank, s.my_cells * cell_m2
    from contests c
    cross join lateral (
      select count(*)::integer as players,
             (array_agg(r.display_name order by r.cells desc, r.display_name, r.owner_id))[1] as leader_name,
             max(r.cells) as leader_cells,
             max(r.rank) filter (where r.owner_id = me) as my_rank,
             max(r.cells) filter (where r.owner_id = me) as my_cells
        from (
          select x.owner_id, x.cells, p.display_name, (rank() over (order by x.cells desc))::integer as rank
            from private.gained_cells(c.starts_at, 'infinity', c.min_cx, c.min_cy, c.max_cx, c.max_cy) x
            join public.profiles p on p.id = x.owner_id and p.display_name is not null
           where x.cells > 0
        ) r
    ) s
   order by c.sort, s.my_rank is null, s.players desc, c.name_en;
end;
$$;

-- Badges ------------------------------------------------------------------------------------------------------------

-- The badge catalogue. Names and descriptions are app strings (keyed by id); goal is the number to reach, in the
-- badge's own unit (activities, loops, metres, square metres, level, times placed).
create table private.badges (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,40}$'),
  sort integer not null unique,
  goal double precision not null check (goal > 0)
);

comment on table private.badges is 'Collectable badges: milestones and season / competition placings. Step 25.';

insert into private.badges (id, sort, goal) values
  ('first_activity', 10, 1),     -- activities that earned (finished, unflagged)
  ('first_loop', 20, 1),         -- loops closed
  ('distance_50km', 30, 50000),  -- metres moved in earning activities
  ('distance_500km', 40, 500000),
  ('held_1ha', 50, 10000),       -- most square metres ever held at once
  ('held_25ha', 60, 250000),
  ('level_5', 70, 5),
  ('level_10', 80, 10),
  ('city_week_podium', 90, 1),   -- finished city weeks in the podium
  ('city_week_winner', 100, 1),  -- finished city weeks won
  ('season_top', 110, 1),        -- finished seasons in the top season_top_size
  ('season_winner', 120, 1);     -- finished seasons won

alter table private.badges enable row level security;
revoke all on table private.badges from public, anon, authenticated;

-- Security definer, stated reason: reads XP tuning, area peaks and contest results from private tables. Takes no user
-- id: everything is the caller's. One row per badge with progress toward it and how many times it was earned
-- (milestones once; placings once per season / week).
create function private.my_badges()
returns table (badge_id text, earned boolean, progress double precision, goal double precision, times integer)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as id
  ), prog as (
    select p.level, p.best_area_held_m2, p.first_loop_done from private.my_progress() p
  ), acts as (
    select count(*) as n, coalesce(sum(a.distance_m), 0) as distance_m
      from public.activities a
      join public.capture_results r on r.activity_id = a.id and r.status = 'done'
     where a.owner_id = (select id from me) and cardinality(a.flags) = 0
  ), places as (
    select count(*) filter (where c.rank <= (select s.competition_podium_size from private.season_config s)) as podium,
           count(*) filter (where c.rank = 1) as wins
      from private.competition_results c where c.owner_id = (select id from me)
  ), seasons as (
    select count(*) filter (where r.rank <= (select s.season_top_size from private.season_config s)) as top,
           count(*) filter (where r.rank = 1) as wins
      from private.season_results r where r.owner_id = (select id from me)
  ), values_ as (
    select v.id, v.value, v.times
      from acts, prog, places, seasons,
           lateral (values
             ('first_activity', acts.n::double precision, null::bigint),
             ('first_loop', case when prog.first_loop_done then 1 else 0 end::double precision, null),
             ('distance_50km', acts.distance_m, null),
             ('distance_500km', acts.distance_m, null),
             ('held_1ha', prog.best_area_held_m2, null),
             ('held_25ha', prog.best_area_held_m2, null),
             ('level_5', prog.level::double precision, null),
             ('level_10', prog.level::double precision, null),
             ('city_week_podium', places.podium::double precision, places.podium),
             ('city_week_winner', places.wins::double precision, places.wins),
             ('season_top', seasons.top::double precision, seasons.top),
             ('season_winner', seasons.wins::double precision, seasons.wins)
           ) as v (id, value, times)
  )
  select b.id, v.value >= b.goal, least(v.value, b.goal), b.goal,
         coalesce(v.times, case when v.value >= b.goal then 1 else 0 end)::integer
    from private.badges b
    join values_ v on v.id = b.id
   where (select id from me) is not null
   order by b.sort
$$;

-- Skins -------------------------------------------------------------------------------------------------------------

-- Fill patterns for a player's land. Each but 'plain' is unlocked by a badge; the app holds the pattern images.
create table private.skins (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,40}$'),
  sort integer not null unique,
  badge_id text references private.badges (id),
  check ((id = 'plain') = (badge_id is null))
);

comment on table private.skins is 'Territory skins (fill patterns) and the badge that unlocks each. Step 25.';

insert into private.skins (id, sort, badge_id) values
  ('plain', 0, null),
  ('stripes', 10, 'first_loop'),
  ('dots', 20, 'distance_50km'),
  ('chevrons', 30, 'level_5'),
  ('jaali', 40, 'city_week_podium'),
  ('phool', 50, 'season_top');

alter table private.skins enable row level security;
revoke all on table private.skins from public, anon, authenticated;

-- The skin each player chose (no row = plain). Written only by set_territory_skin; shown to everyone with their land.
create table private.territory_skins (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  skin_id text not null references private.skins (id),
  updated_at timestamptz not null default now()
);

comment on table private.territory_skins is 'The territory skin each player chose (none = plain). Step 25.';

alter table private.territory_skins enable row level security;
revoke all on table private.territory_skins from public, anon, authenticated;

-- Security definer, stated reason: the catalogue, badges and choices live in private tables. Takes no user id.
create function private.my_skins()
returns table (skin_id text, badge_id text, unlocked boolean, selected boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select coalesce((select t.skin_id from private.territory_skins t where t.owner_id = (select auth.uid())),
                    'plain') as skin_id
  )
  select s.id, s.badge_id,
         s.badge_id is null or coalesce((select b.earned from private.my_badges() b where b.badge_id = s.badge_id),
                                        false),
         s.id = (select mine.skin_id from mine)
    from private.skins s
   where (select auth.uid()) is not null
   order by s.sort
$$;

-- Security definer, stated reason: writes a private table. Takes no user id: sets auth.uid()'s skin. An unknown skin
-- is an error; a locked one is refused (false), so the app can say so.
create function private.set_territory_skin(p_skin text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  is_unlocked boolean;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select k.unlocked into is_unlocked from private.my_skins() k where k.skin_id = p_skin;
  if not found then
    raise exception 'unknown skin' using errcode = '22023';
  end if;
  if not is_unlocked then
    return false;
  end if;
  if p_skin = 'plain' then
    delete from private.territory_skins t where t.owner_id = me;
  else
    insert into private.territory_skins as t (owner_id, skin_id) values (me, p_skin)
    on conflict (owner_id) do update set skin_id = excluded.skin_id, updated_at = now();
  end if;
  return true;
end;
$$;

-- Territory with skins --------------------------------------------------------------------------------------------

-- Step 12's territories_in_view plus each owner's skin (a new result column, so drop and recreate).
drop function public.territories_in_view(double precision, double precision, double precision, double precision,
  double precision);
drop function private.territories_in_view(double precision, double precision, double precision, double precision,
  double precision);

-- Security definer, stated reason: other players' territory, names and skins are not readable by clients. Unchanged
-- from step 12 apart from the skin: shapes, names, total area and skin only, bounded viewport and owner count.
create function private.territories_in_view(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_zoom double precision
)
returns table (is_mine boolean, display_name text, total_area_m2 double precision, geojson json, skin text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  cfg private.territory_config;
  view_box extensions.geometry;
  grid_box extensions.geometry;
  clip extensions.geometry;
  tol_deg double precision;
  decimals integer := case when p_zoom >= 15 then 6 when p_zoom >= 12 then 5 else 4 end;
  cell_m2 double precision := private.grid_cell_size_m() ^ 2;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_west is null or p_south is null or p_east is null or p_north is null or p_zoom is null
     or not (p_west >= -180 and p_east <= 180 and p_west < p_east)
     or not (p_south >= -85 and p_north <= 85 and p_south < p_north)
     or not (p_zoom between 0 and 24) then
    raise exception 'invalid viewport' using errcode = '22023';
  end if;
  select * into strict cfg from private.territory_config;

  view_box := extensions.st_makeenvelope(p_west, p_south, p_east, p_north, 4326);
  grid_box := extensions.st_transform(view_box, private.grid_srid());
  if greatest(extensions.st_xmax(grid_box) - extensions.st_xmin(grid_box),
              extensions.st_ymax(grid_box) - extensions.st_ymin(grid_box)) > cfg.max_view_span_m then
    return;
  end if;

  clip := extensions.st_expand(view_box, (p_east - p_west) * 0.25, (p_north - p_south) * 0.25);
  tol_deg := greatest(
    cfg.min_simplify_m,
    cfg.simplify_px * 78271.517 * cos(radians((p_south + p_north) / 2)) / 2 ^ p_zoom
  ) / 111320;

  return query
    with in_view as (
      select t.owner_id, sum(t.cell_count) as cells_in_view
        from private.territories t
       where t.geom operator(extensions.&&) clip
       group by t.owner_id
       order by cells_in_view desc, t.owner_id
       limit cfg.max_view_owners
    ), shapes as (
      select v.owner_id, v.cells_in_view,
             extensions.st_simplifypreservetopology(
               extensions.st_intersection(extensions.st_union(t.geom), clip), tol_deg
             ) as g
        from in_view v
        join private.territories t on t.owner_id = v.owner_id and t.geom operator(extensions.&&) clip
       group by v.owner_id, v.cells_in_view
    )
    select s.owner_id = caller,
           p.display_name,
           (select sum(a.cell_count) from private.territories a where a.owner_id = s.owner_id) * cell_m2,
           extensions.st_asgeojson(extensions.st_multi(extensions.st_collectionextract(s.g, 3)), decimals)::json,
           coalesce(k.skin_id, 'plain')
      from shapes s
      join public.profiles p on p.id = s.owner_id
      left join private.territory_skins k on k.owner_id = s.owner_id
     where not extensions.st_isempty(extensions.st_collectionextract(s.g, 3))
     order by s.cells_in_view desc, s.owner_id;
end;
$$;

comment on function private.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) is
  'Territory shapes, owner names, total areas and skins in a viewport. Only reachable through public.territories_in_view.';

create function public.territories_in_view(
  west double precision, south double precision, east double precision, north double precision,
  zoom double precision
)
returns table (is_mine boolean, display_name text, total_area_m2 double precision, geojson json, skin text)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.territories_in_view(west, south, east, north, zoom);
$$;

comment on function public.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) is
  'Territory in a viewport (lng/lat bounds, Mapbox zoom): one smoothed MultiPolygon per owner, with name, area and skin.';

revoke all on function private.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) from public, anon, authenticated;
grant execute on function private.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) to authenticated;
revoke all on function public.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) from public, anon, authenticated;
grant execute on function public.territories_in_view(double precision, double precision, double precision,
  double precision, double precision) to authenticated;

-- Public RPCs (security invoker, thin) ----------------------------------------------------------------------------

revoke all on function private.competitions() from public, anon, authenticated;
revoke all on function private.my_badges() from public, anon, authenticated;
revoke all on function private.my_skins() from public, anon, authenticated;
revoke all on function private.set_territory_skin(text) from public, anon, authenticated;
grant execute on function private.competitions() to authenticated;
grant execute on function private.my_badges() to authenticated;
grant execute on function private.my_skins() to authenticated;
grant execute on function private.set_territory_skin(text) to authenticated;

create function public.competitions()
returns table (kind text, region_id text, name_en text, name_ur text, starts_at timestamptz, ends_at timestamptz,
               players integer, leader_name text, leader_area_m2 double precision, my_rank integer,
               my_area_m2 double precision)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.competitions() $$;

comment on function public.competitions() is
  'The running season and every city''s weekly competition: window, players, leader (name + area), the caller''s rank.';

create function public.my_badges()
returns table (badge_id text, earned boolean, progress double precision, goal double precision, times integer)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_badges() $$;

comment on function public.my_badges() is 'The caller''s badges: earned, progress toward the goal, times earned.';

create function public.my_skins()
returns table (skin_id text, badge_id text, unlocked boolean, selected boolean)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_skins() $$;

comment on function public.my_skins() is 'Territory skins: which badge unlocks each, unlocked, the caller''s choice.';

create function public.set_territory_skin(p_skin text)
returns boolean
language sql
volatile
security invoker
set search_path = ''
as $$ select private.set_territory_skin(p_skin) $$;

comment on function public.set_territory_skin(text) is
  'Chooses the caller''s territory skin. False when it is still locked; unknown skins are an error (22023).';

revoke all on function public.competitions() from public, anon;
revoke all on function public.my_badges() from public, anon;
revoke all on function public.my_skins() from public, anon;
revoke all on function public.set_territory_skin(text) from public, anon;
grant execute on function public.competitions() to authenticated;
grant execute on function public.my_badges() to authenticated;
grant execute on function public.my_skins() to authenticated;
grant execute on function public.set_territory_skin(text) to authenticated;

-- Export ------------------------------------------------------------------------------------------------------------

-- Security definer, stated reason: skins and results live in private tables. Takes no user id: the caller's skin and
-- placings only, for export_my_data.
create function private.export_contests()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'territory_skin', coalesce((select k.skin_id from private.territory_skins k where k.owner_id = (select auth.uid())),
                               'plain'),
    'season_results', coalesce((
      select json_agg(json_build_object('season_start', r.starts_at, 'rank', r.rank, 'area_m2', r.area_m2)
                      order by r.starts_at)
        from private.season_results r where r.owner_id = (select auth.uid())), '[]'::json),
    'competition_results', coalesce((
      select json_agg(json_build_object('week_start', r.starts_at, 'place', r.region_id, 'rank', r.rank,
                                        'area_m2', r.area_m2) order by r.starts_at, r.region_id)
        from private.competition_results r where r.owner_id = (select auth.uid())), '[]'::json)
  )
$$;

revoke all on function private.export_contests() from public, anon, authenticated;
grant execute on function private.export_contests() to authenticated;

-- Step 24's export plus 'contests': the territory skin and the player's season and competition placings.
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
    'contests', private.export_contests(),
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
