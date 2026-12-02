-- Step 23: progress (game-design.md §7 q10, decided by the owner). Everything here is derived on the server from
-- stored capture results, so it counts past activities, follows re-runs and never trusts the client.
--
-- XP per activity = 10 per km moved + 10 per hectare of new land + 15 per hectare taken from rivals (uncapped), times
-- a daily streak bonus: +10 % for each consecutive earlier day with an activity, up to +50 % (days in Pakistan time).
-- Only finished (status 'done'), unflagged activities earn XP or keep a streak going. Levels: reaching level L + 1
-- costs level_base_xp * level_growth ^ (L - 1) more XP (100, 120, 144, ...), with no top level.
--
-- Also: rivals (from private.activity_captures, which now records whose cell a 'taken' row took), personal bests
-- (largest single claim, biggest loop, most area ever held), one-off challenges and a private avatars bucket.

-- Tuning ------------------------------------------------------------------------------------------------------------

create table private.progress_config (
  id boolean primary key default true check (id),
  xp_per_km double precision not null check (xp_per_km >= 0),
  xp_per_new_ha double precision not null check (xp_per_new_ha >= 0),
  xp_per_taken_ha double precision not null check (xp_per_taken_ha >= 0),
  streak_bonus_per_day double precision not null check (streak_bonus_per_day >= 0),
  streak_bonus_max double precision not null check (streak_bonus_max >= 0),
  -- The calendar a "day" of a streak follows.
  streak_time_zone text not null,
  level_base_xp double precision not null check (level_base_xp > 0),
  level_growth double precision not null check (level_growth > 1)
);

comment on table private.progress_config is 'XP rates, streak bonus and level curve (one row). Step 23.';

insert into private.progress_config
  (xp_per_km, xp_per_new_ha, xp_per_taken_ha, streak_bonus_per_day, streak_bonus_max, streak_time_zone,
   level_base_xp, level_growth)
values (10, 10, 15, 0.10, 0.50, 'Asia/Karachi', 100, 1.2);

alter table private.progress_config enable row level security;
revoke all on table private.progress_config from public, anon, authenticated;

-- Whose cell a capture took --------------------------------------------------------------------------------------

-- Only 'taken' rows have one (null for rows captured before step 23 and once that player deletes their account).
alter table private.activity_captures
  add column from_owner_id uuid references public.profiles (id) on delete set null;

comment on column private.activity_captures.from_owner_id is
  'For a ''taken'' cell: the player who owned it just before. Feeds rivals (public.my_rivals).';

create index activity_captures_from_owner_idx on private.activity_captures (from_owner_id)
  where outcome = 'taken';

-- Step 11's body plus the rival's id in the result (a new result column needs drop + create).
drop function private.contest_cells(uuid, integer[], integer[]);
create function private.contest_cells(p_activity_id uuid, p_cxs integer[], p_cys integer[])
returns table (cx integer, cy integer, won boolean, from_owner_id uuid)
language sql
volatile
security invoker
set search_path = ''
as $$
  with rival as (
    select cl.cx, cl.cy, cl.owner_id,
           private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id) as won
      from unnest(p_cxs, p_cys) as cv (cx, cy)
      join public.cells cl on cl.cx = cv.cx and cl.cy = cv.cy
      join public.activities a on a.id = p_activity_id
     where cl.owner_id <> a.owner_id
       for update of cl
  ), taken as (
    update public.cells cl
       set owner_id = a.owner_id, activity_id = a.id, captured_at = a.ended_at
      from rival, public.activities a
     where a.id = p_activity_id
       and rival.won
       and cl.cx = rival.cx and cl.cy = rival.cy
       and cl.owner_id <> a.owner_id
       and private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id)
    returning cl.cx, cl.cy
  )
  -- A win is what the update actually changed, never the snapshot's guess.
  select rival.cx, rival.cy, taken.cx is not null, rival.owner_id
    from rival left join taken on taken.cx = rival.cx and taken.cy = rival.cy;
$$;

revoke all on function private.contest_cells(uuid, integer[], integer[]) from public, anon, authenticated;

-- Step 11's capture (renamed capture_cells in step 12) plus from_owner_id: recorded for 'taken' cells and kept with
-- the outcome on a re-run. Otherwise unchanged and still idempotent.
create or replace function private.capture_cells(p_activity_id uuid)
returns table (captured integer, kept integer, taken integer, too_late integer)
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
  prev_cxs integer[];
  prev_cys integer[];
  prev_outcomes private.capture_outcome[];
  prev_from uuid[];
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

  with d as (
    delete from private.activity_captures ac where ac.activity_id = p_activity_id
    returning ac.cx, ac.cy, ac.outcome, ac.from_owner_id
  )
  select array_agg(d.cx), array_agg(d.cy), array_agg(d.outcome), array_agg(d.from_owner_id)
    into prev_cxs, prev_cys, prev_outcomes, prev_from
    from d;

  -- On a re-run, a cell this activity can't change (it holds the claim, or a newer one does) keeps the outcome its
  -- earlier run recorded, so its result is stable even if newer activities took cells from it since.
  insert into private.activity_captures (activity_id, cx, cy, outcome, from_owner_id)
  select p_activity_id, prev.cx, prev.cy, prev.outcome, prev.from_owner_id
    from unnest(prev_cxs, prev_cys, prev_outcomes, prev_from) as prev (cx, cy, outcome, from_owner_id)
    join unnest(cxs, cys) as cv (cx, cy) on cv.cx = prev.cx and cv.cy = prev.cy
    join public.cells cl on cl.cx = prev.cx and cl.cy = prev.cy
    join public.activities a on a.id = p_activity_id
   where not private.claim_is_newer(a.ended_at, a.id, cl.captured_at, cl.activity_id);

  -- Contest before keep: cells taken here are the player's own by the time keep_own_cells runs, and the first
  -- recorded outcome for a cell stands.
  insert into private.activity_captures (activity_id, cx, cy, outcome, from_owner_id)
  select p_activity_id, r.cx, r.cy, case when r.won then 'taken' else 'too_late' end::private.capture_outcome,
         case when r.won then r.from_owner_id end
    from private.contest_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, r.cx, r.cy, 'kept'
    from private.keep_own_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  insert into private.activity_captures (activity_id, cx, cy, outcome)
  select p_activity_id, r.cx, r.cy, 'captured'
    from private.claim_unclaimed_cells(p_activity_id, cxs, cys) r
  on conflict do nothing;

  return query
    select (count(*) filter (where ac.outcome = 'captured'))::integer,
           (count(*) filter (where ac.outcome = 'kept'))::integer,
           (count(*) filter (where ac.outcome = 'taken'))::integer,
           (count(*) filter (where ac.outcome = 'too_late'))::integer
      from private.activity_captures ac
     where ac.activity_id = p_activity_id;
end;
$$;

-- XP and levels ---------------------------------------------------------------------------------------------------

-- XP for one activity before the streak bonus. Flagged or unfinished activities earn none.
create function private.activity_base_xp(
  p_status public.activity_status,
  p_flags public.activity_flag[],
  p_distance_m double precision,
  p_new_m2 double precision,
  p_taken_m2 double precision
)
returns double precision
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when p_status <> 'done' or cardinality(p_flags) > 0 then 0
    else c.xp_per_km * coalesce(p_distance_m, 0) / 1000
       + c.xp_per_new_ha * coalesce(p_new_m2, 0) / 10000
       + c.xp_per_taken_ha * coalesce(p_taken_m2, 0) / 10000
  end
    from private.progress_config c
$$;

-- The streak bonus multiplier for an activity on day `p_streak_days` of a run of consecutive active days.
create function private.streak_multiplier(p_streak_days integer)
returns double precision
language sql
stable
security invoker
set search_path = ''
as $$
  select 1 + least(c.streak_bonus_max, c.streak_bonus_per_day * greatest(coalesce(p_streak_days, 1) - 1, 0))
    from private.progress_config c
$$;

-- Each of a player's activities with its XP. A day counts towards a streak when it has at least one finished,
-- unflagged activity; an activity's streak is the length of the run of such days ending on its own day.
create function private.activity_xp(p_owner uuid)
returns table (activity_id uuid, day date, streak_days integer, xp bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with config as (
    select c.streak_time_zone as tz from private.progress_config c
  ), acts as (
    select a.id,
           (a.ended_at at time zone (select tz from config))::date as day,
           private.activity_base_xp(coalesce(r.status, a.status), a.flags, a.distance_m, r.new_m2, r.taken_m2)
             as base_xp,
           coalesce(r.status, a.status) = 'done' and cardinality(a.flags) = 0 as counts
      from public.activities a
      left join public.capture_results r on r.activity_id = a.id
     where a.owner_id = p_owner
  ), days as (
    select distinct acts.day from acts where acts.counts
  ), runs as (
    -- Gaps and islands: consecutive days share day - row_number().
    select days.day, days.day - (row_number() over (order by days.day))::integer as island from days
  ), streaks as (
    select runs.day, (row_number() over (partition by runs.island order by runs.day))::integer as streak_days
      from runs
  )
  select acts.id, acts.day, s.streak_days,
         round(acts.base_xp * private.streak_multiplier(s.streak_days))::bigint
    from acts
    left join streaks s on s.day = acts.day
$$;

-- XP needed in total to reach level p_level (level 1 = 0).
create function private.level_threshold(p_level integer, p_base double precision, p_growth double precision)
returns bigint
language sql
immutable
security invoker
set search_path = ''
as $$
  select round(p_base * (power(p_growth, greatest(p_level, 1) - 1) - 1) / (p_growth - 1))::bigint
$$;

-- The level for a total XP, with the XP where it started and where the next one starts.
create function private.level_for_xp(p_xp bigint, p_base double precision, p_growth double precision)
returns table (level integer, level_xp bigint, next_level_xp bigint)
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  l integer;
begin
  -- Closed form, then nudged by one in case floating point put it on the wrong side of a threshold.
  l := floor(ln(greatest(p_xp, 0) * (p_growth - 1) / p_base + 1) / ln(p_growth))::integer + 1;
  while l > 1 and private.level_threshold(l, p_base, p_growth) > p_xp loop
    l := l - 1;
  end loop;
  while private.level_threshold(l + 1, p_base, p_growth) <= p_xp loop
    l := l + 1;
  end loop;
  return query select l, private.level_threshold(l, p_base, p_growth), private.level_threshold(l + 1, p_base, p_growth);
end;
$$;

-- Most area ever held ---------------------------------------------------------------------------------------------

-- A player's area only grows when one of their own activities is captured, so the peak is checked then.
create table private.area_held_bests (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  best_m2 double precision not null check (best_m2 >= 0),
  reached_at timestamptz not null default now()
);

comment on table private.area_held_bests is
  'The most area each player has held at once (cells x cell area), updated after each of their captures.';

alter table private.area_held_bests enable row level security;
revoke all on table private.area_held_bests from public, anon, authenticated;

create function private.record_area_held_best()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  held double precision;
begin
  select count(*) * private.grid_cell_size_m() ^ 2 into held from public.cells c where c.owner_id = new.owner_id;
  insert into private.area_held_bests as b (owner_id, best_m2)
  values (new.owner_id, held)
  on conflict (owner_id) do update
    set best_m2 = excluded.best_m2, reached_at = now()
    where excluded.best_m2 > b.best_m2;
  return null;
end;
$$;

revoke all on function private.record_area_held_best() from public, anon, authenticated;

create trigger capture_results_area_held_best
  after insert or update of status, covered_m2 on public.capture_results
  for each row when (new.status = 'done')
  execute function private.record_area_held_best();

insert into private.area_held_bests (owner_id, best_m2)
select c.owner_id, count(*) * private.grid_cell_size_m() ^ 2 from public.cells c group by c.owner_id;

-- Avatars -----------------------------------------------------------------------------------------------------------

-- One square JPEG per player at <uid>/avatar.jpg (the app resizes it to 512 px first). Private: only the owner reads it
-- for now (other players see names only until the social step decides otherwise). Removed by the app through the
-- Storage API before account deletion (storage rows can't be deleted from SQL; their files would be orphaned).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg']);

create policy "avatars: owner can read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
create policy "avatars: owner can upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
create policy "avatars: owner can replace" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg')
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
create policy "avatars: owner can remove" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');

-- The Progress segment --------------------------------------------------------------------------------------------

-- Security definer, stated reason: XP tuning and the area-held peaks live in private tables clients can't read. Takes
-- no user id: every row it reads is filtered to auth.uid() explicitly.
create function private.my_progress()
returns table (
  xp bigint,
  level integer,
  level_xp bigint,
  next_level_xp bigint,
  -- Consecutive active days up to today (or yesterday, so a streak isn't shown as lost before the day is over).
  streak_days integer,
  -- The bonus the streak adds to today's activities, in percent (0 without a streak).
  streak_bonus_pct integer,
  area_held_m2 double precision,
  best_area_held_m2 double precision,
  best_claim_m2 double precision,
  best_loop_m2 double precision,
  first_loop_done boolean,
  privacy_zone_done boolean,
  profile_picture_done boolean,
  planned_route_done boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as id
  ), config as (
    select c.* from private.progress_config c
  ), xp as (
    select x.* from private.activity_xp((select id from me)) x
  ), total as (
    select coalesce(sum(xp.xp), 0)::bigint as xp from xp
  ), last_day as (
    select xp.day, xp.streak_days from xp where xp.streak_days is not null order by xp.day desc limit 1
  ), earned as (
    -- Bests count only activities that could earn XP: finished and unflagged.
    select a.loop_area_m2, r.new_m2 + r.taken_m2 as claimed_m2
      from public.activities a
      join public.capture_results r on r.activity_id = a.id
     where a.owner_id = (select id from me) and r.status = 'done' and cardinality(a.flags) = 0
  ), held as (
    select count(*) * private.grid_cell_size_m() ^ 2 as m2 from public.cells c where c.owner_id = (select id from me)
  ), streak as (
    select coalesce((
             select ld.streak_days from last_day ld
              where ld.day >= (now() at time zone (select streak_time_zone from config))::date - 1
           ), 0) as days
  )
  select total.xp, lv.level, lv.level_xp, lv.next_level_xp,
         streak.days,
         case when streak.days = 0 then 0
              else round((private.streak_multiplier(streak.days) - 1) * 100)::integer end,
         held.m2,
         greatest(held.m2, coalesce((select b.best_m2 from private.area_held_bests b where b.owner_id = (select id from me)), 0)),
         coalesce((select max(e.claimed_m2) from earned e), 0),
         coalesce((select max(e.loop_area_m2) from earned e), 0),
         exists (select 1 from earned e where e.loop_area_m2 > 0),
         exists (select 1 from public.privacy_zones z where z.owner_id = (select id from me)),
         exists (
           select 1 from storage.objects o
            where o.bucket_id = 'avatars' and o.name = (select id from me)::text || '/avatar.jpg'
         ),
         exists (select 1 from public.routes rt where rt.owner_id = (select id from me))
    from total, held, config, streak,
         lateral private.level_for_xp(total.xp, config.level_base_xp, config.level_growth) lv
   where (select id from me) is not null
$$;

revoke all on function private.my_progress() from public, anon, authenticated;
grant execute on function private.my_progress() to authenticated;

create function public.my_progress()
returns table (
  xp bigint, level integer, level_xp bigint, next_level_xp bigint, streak_days integer, streak_bonus_pct integer,
  area_held_m2 double precision, best_area_held_m2 double precision, best_claim_m2 double precision,
  best_loop_m2 double precision, first_loop_done boolean, privacy_zone_done boolean, profile_picture_done boolean,
  planned_route_done boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.my_progress()
$$;

comment on function public.my_progress() is
  'The caller''s XP, level, streak, area held and bests, and onboarding challenges. Owner-only, derived.';

revoke all on function public.my_progress() from public, anon;
grant execute on function public.my_progress() to authenticated;
-- The helpers run inside definer functions and the worker only.
revoke all on function private.activity_base_xp(public.activity_status, public.activity_flag[], double precision,
  double precision, double precision) from public, anon, authenticated;
revoke all on function private.streak_multiplier(integer) from public, anon, authenticated;
revoke all on function private.activity_xp(uuid) from public, anon, authenticated;
revoke all on function private.level_threshold(integer, double precision, double precision) from public, anon, authenticated;
revoke all on function private.level_for_xp(bigint, double precision, double precision) from public, anon, authenticated;

-- Rivals --------------------------------------------------------------------------------------------------------------

-- Security definer, stated reason: rivals come from other players' activities and display names, which RLS hides
-- from the caller. Takes no user id (acts on auth.uid() only) and returns names and area totals: no cells, places,
-- activities or times.
create function private.my_rivals(p_limit integer default 5)
returns table (direction text, display_name text, area_m2 double precision)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as id
  ), took_from as (
    select ac.from_owner_id as rival, count(*) as cells
      from public.activities a
      join private.activity_captures ac on ac.activity_id = a.id
     where a.owner_id = (select id from me) and ac.outcome = 'taken' and ac.from_owner_id is not null
     group by ac.from_owner_id
  ), took_yours as (
    select a.owner_id as rival, count(*) as cells
      from private.activity_captures ac
      join public.activities a on a.id = ac.activity_id
     where ac.from_owner_id = (select id from me) and ac.outcome = 'taken'
     group by a.owner_id
  ), ranked as (
    select 'took_from' as direction, t.rival, t.cells,
           row_number() over (order by t.cells desc, t.rival) as n
      from took_from t
     where t.rival <> (select id from me)
    union all
    select 'took_yours', t.rival, t.cells, row_number() over (order by t.cells desc, t.rival)
      from took_yours t
     where t.rival <> (select id from me)
  )
  select r.direction, p.display_name, r.cells * private.grid_cell_size_m() ^ 2
    from ranked r
    join public.profiles p on p.id = r.rival and p.display_name is not null
   where r.n <= least(greatest(coalesce(p_limit, 5), 1), 20)
     and (select id from me) is not null
   order by r.direction, r.cells desc, p.display_name
$$;

revoke all on function private.my_rivals(integer) from public, anon, authenticated;
grant execute on function private.my_rivals(integer) to authenticated;

create function public.my_rivals()
returns table (direction text, display_name text, area_m2 double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.my_rivals(5)
$$;

comment on function public.my_rivals() is
  'Players the caller took the most area from (took_from) and who took the most from them (took_yours), top 5 '
  'each: names and area only.';

revoke all on function public.my_rivals() from public, anon;
grant execute on function public.my_rivals() to authenticated;
