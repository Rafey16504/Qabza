-- Seasons and competitions (step 25): season board (land gained this calendar month), the competitions list, results
-- recorded once per finished season / city week, badges, and territory skins shown with everyone's land.
-- Alice and Bob walked the same Lahore street this week (Bob took part of it); Carol walked in Karachi this week and in
-- Lahore 40 days ago; Dave's Karachi walk was flagged; Eve (no name) walked in Karachi.
begin;
select plan(35);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.competitions()', 'execute')
    and not has_function_privilege('anon', 'public.my_badges()', 'execute')
    and not has_function_privilege('anon', 'public.my_skins()', 'execute')
    and not has_function_privilege('anon', 'public.set_territory_skin(text)', 'execute'),
  'anon runs none of the season RPCs'
);
select ok(
  has_function_privilege('authenticated', 'public.competitions()', 'execute')
    and has_function_privilege('authenticated', 'public.my_badges()', 'execute')
    and has_function_privilege('authenticated', 'public.my_skins()', 'execute')
    and has_function_privilege('authenticated', 'public.set_territory_skin(text)', 'execute'),
  'signed-in players run them'
);
select ok(
  not has_table_privilege('authenticated', 'private.season_results', 'select')
    and not has_table_privilege('authenticated', 'private.competition_results', 'select')
    and not has_table_privilege('authenticated', 'private.territory_skins', 'select')
    and not has_table_privilege('authenticated', 'private.skins', 'select')
    and not has_table_privilege('authenticated', 'private.badges', 'select')
    and not has_table_privilege('authenticated', 'private.season_config', 'select'),
  'clients cannot read results, skins, badges or tuning directly'
);
select ok(
  not has_function_privilege('authenticated', 'private.finalize_contests(timestamptz)', 'execute')
    and not has_function_privilege('authenticated',
      'private.gained_cells(timestamptz, timestamptz, integer, integer, integer, integer)', 'execute'),
  'clients cannot record results or read raw board helpers'
);
select isnt_empty(
  $$ select 1 from cron.job where command like '%finalize_contests%' $$, 'results are recorded by a cron job'
);
select ok(
  (select bool_and(s.badge_id is null or exists (select 1 from private.badges b where b.id = s.badge_id))
     from private.skins s)
    and exists (select 1 from private.skins where id = 'plain' and badge_id is null),
  'every skin but plain is unlocked by a badge'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.test'),
  ('44444444-4444-4444-8444-444444444444', 'dave@example.test'),
  ('55555555-5555-4555-8555-555555555555', 'eve@example.test');
update public.profiles set display_name = 'Alice' where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set display_name = 'Bob' where id = '22222222-2222-4222-8222-222222222222';
update public.profiles set display_name = 'Carol' where id = '33333333-3333-4333-8333-333333333333';
update public.profiles set display_name = 'Dave' where id = '44444444-4444-4444-8444-444444444444';
-- Eve never finished onboarding (no name).

create temporary table acts (name text primary key, id uuid);
create temporary table codes (owner text primary key, code text);
grant select, insert on acts, codes to authenticated;

create function pg_temp.at(p_lat double precision, p_lng double precision, p_east_m double precision)
returns extensions.geography
language sql
as $$
  select extensions.st_project(extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_east_m, radians(90));
$$;

-- An activity walking east `p_steps` fixes of 1.4 m, one a second, ending `p_ago` before now.
create function pg_temp.walk(p_name text, p_owner uuid, p_lat double precision, p_lng double precision,
                             p_steps integer, p_ago interval)
returns uuid
language plpgsql
as $$
declare
  t_end timestamptz := now() - p_ago;
  t0_ms double precision := extract(epoch from t_end) * 1000 - p_steps * 1000;
  pts extensions.geometry[] := array[]::extensions.geometry[];
  pos extensions.geography;
  trail extensions.geometry;
  new_id uuid;
begin
  for i in 0 .. p_steps loop
    pos := pg_temp.at(p_lat, p_lng, i * 1.4);
    pts := pts || extensions.st_makepointm(
      extensions.st_x(pos::extensions.geometry), extensions.st_y(pos::extensions.geometry), t0_ms + i * 1000);
  end loop;
  trail := extensions.st_setsrid(extensions.st_multi(extensions.st_makeline(pts)), 4326);
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  values (p_owner, gen_random_uuid(), 'walk', to_timestamp(t0_ms / 1000.0), t_end, trail::extensions.geography,
          array_fill(5::real, array[p_steps + 1]), p_steps + 1, extensions.st_length(trail::extensions.geography))
  returning id into new_id;
  insert into acts values (p_name, new_id);
  return new_id;
end;
$$;

create function pg_temp.id(p_name text) returns uuid language sql as $$ select id from acts where name = p_name $$;

-- Capture, then what the worker records afterwards.
create function pg_temp.capture(p_name text)
returns void
language sql
as $$
  select private.capture_cells(pg_temp.id(p_name));
  update public.activities set status = 'done' where id = pg_temp.id(p_name);
  insert into public.capture_results (activity_id, owner_id, status, covered_m2, new_m2, taken_m2)
  select a.id, a.owner_id, 'done', 0,
         100 * (select count(*) from private.activity_captures ac where ac.activity_id = a.id and ac.outcome = 'captured'),
         100 * (select count(*) from private.activity_captures ac where ac.activity_id = a.id and ac.outcome = 'taken')
    from public.activities a where a.id = pg_temp.id(p_name);
$$;

create function pg_temp.as_user(p_id uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

select pg_temp.walk('alice', '11111111-1111-4111-8111-111111111111', 31.45, 74.3, 200, '2 minutes');
select pg_temp.walk('bob', '22222222-2222-4222-8222-222222222222', 31.45, 74.3, 70, '1 minute');
select pg_temp.walk('carol', '33333333-3333-4333-8333-333333333333', 24.9, 67.1, 100, '1 minute');
select pg_temp.walk('carol-old', '33333333-3333-4333-8333-333333333333', 31.5, 74.3, 100, '40 days');
select pg_temp.walk('dave', '44444444-4444-4444-8444-444444444444', 24.95, 67.1, 50, '1 minute');
select pg_temp.walk('eve', '55555555-5555-4555-8555-555555555555', 24.85, 67.1, 100, '1 minute');
update public.activities set flags = '{vehicle_speed}' where id = pg_temp.id('dave');
select pg_temp.capture('carol-old');
select pg_temp.capture('alice');
select pg_temp.capture('bob');
select pg_temp.capture('carol');
select pg_temp.capture('dave');
select pg_temp.capture('eve');
select private.rebuild_all_territories();

-- Season board -------------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select results_eq(
  $$ select display_name from public.leaderboard('season', 'all') order by place $$,
  $$ values ('Alice'), ('Carol'), ('Bob') $$,
  'the season board ranks land gained this month (flagged and nameless players left out)'
);
select is(
  (select area_m2 from public.leaderboard('season', 'all') where display_name = 'Carol'),
  (select area_m2 from public.leaderboard('week', 'all') where display_name = 'Carol'),
  'land gained before the season started does not count'
);
select results_eq(
  $$ select display_name from public.leaderboard('season', 'all', 'karachi') order by place $$,
  $$ values ('Carol') $$,
  'a season board can be limited to a place'
);
select is(
  (select players from public.leaderboard_regions('season') where region_id = 'lahore'), 2,
  'places rank by season too'
);
select throws_ok($$ select * from public.leaderboard('month', 'all') $$, '22023', 'unknown leaderboard',
  'unknown boards are refused');

-- Competitions list --------------------------------------------------------------------------------------------
select results_eq(
  $$ select kind, players, leader_name, my_rank from public.competitions() limit 1 $$,
  $$ values ('season', 3, 'Alice', 3) $$,
  'the running season comes first, with its leader and the caller''s rank'
);
select ok(
  (select ends_at > now() and starts_at <= now() from public.competitions() where kind = 'season'),
  'the season is running now'
);
select results_eq(
  $$ select region_id, players, leader_name, my_rank from public.competitions() where kind = 'city_week' limit 1 $$,
  $$ values ('lahore', 2, 'Alice', 2) $$,
  'city competitions the caller is in come first'
);
select is(
  (select ends_at - starts_at from public.competitions() where region_id = 'karachi'), interval '7 days',
  'a city competition lasts a week'
);
select is(
  (select count(*)::integer from public.competitions() where kind = 'city_week'),
  12,
  'every city has a weekly competition'
);
select is(
  (select players from public.competitions() where region_id = 'karachi'), 1,
  'flagged and nameless players do not take part'
);

-- Recording results --------------------------------------------------------------------------------------------
reset role;
create temporary table week_end as select private.calendar_shift(private.week_start(), interval '9 days') as at;
select ok(private.finalize_contests((select at from week_end)) >= 1, 'a finished week is recorded after the grace');
select results_eq(
  $$ select region_id, p.display_name, rank from private.competition_results r
       join public.profiles p on p.id = r.owner_id
      where r.starts_at = private.week_start() order by region_id, rank $$,
  $$ values ('karachi', 'Carol', 1), ('lahore', 'Alice', 1), ('lahore', 'Bob', 2) $$,
  'each city''s podium is recorded'
);
select is(private.finalize_contests((select at from week_end)), 0, 'recording again changes nothing');
select is(
  private.finalize_contests(private.calendar_shift(private.week_start(), interval '7 days 1 hour')), 0,
  'nothing is recorded during the grace period'
);
select ok(
  private.finalize_contests(private.calendar_shift(private.season_start(now()), interval '1 month 2 days')) >= 1,
  'a finished season is recorded'
);
select results_eq(
  $$ select p.display_name, rank from private.season_results r join public.profiles p on p.id = r.owner_id
      where r.starts_at = private.season_start(now()) order by rank $$,
  $$ values ('Alice', 1), ('Carol', 2), ('Bob', 3) $$,
  'the season''s top players are recorded'
);

-- Badges -------------------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select results_eq(
  $$ select badge_id, earned, times from public.my_badges()
      where badge_id in ('first_activity', 'first_loop', 'city_week_winner', 'season_winner') order by badge_id $$,
  $$ values ('city_week_winner', true, 1), ('first_activity', true, 1), ('first_loop', false, 0),
            ('season_winner', true, 1) $$,
  'Alice earned her milestones and placings'
);
select ok(
  (select progress < goal and progress > 0 from public.my_badges() where badge_id = 'distance_50km'),
  'progress toward a badge is shown'
);
select is((select count(*)::integer from public.my_badges()), 12, 'every badge is listed');

-- Skins --------------------------------------------------------------------------------------------------------
select results_eq(
  $$ select skin_id, unlocked, selected from public.my_skins() where skin_id in ('plain', 'stripes', 'jaali')
      order by skin_id $$,
  $$ values ('jaali', true, false), ('plain', true, true), ('stripes', false, false) $$,
  'skins unlock with their badge; plain is the default'
);
select is(public.set_territory_skin('stripes'), false, 'a locked skin is refused');
select is(public.set_territory_skin('jaali'), true, 'an unlocked skin is chosen');
select is((select skin_id from public.my_skins() where selected), 'jaali', 'the choice sticks');
select throws_ok($$ select public.set_territory_skin('neon') $$, '22023', 'unknown skin', 'unknown skins are refused');
select is(
  (public.export_my_data() -> 'contests' ->> 'territory_skin'), 'jaali', 'the export has the skin'
);
select is(
  json_array_length(public.export_my_data() -> 'contests' -> 'season_results'), 1, 'the export has the placings'
);

select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select results_eq(
  $$ select is_mine, skin from public.territories_in_view(74.29, 31.44, 74.32, 31.46, 16) order by is_mine $$,
  $$ values (false, 'jaali'), (true, 'plain') $$,
  'everyone sees the owner''s skin on their land'
);

-- Account deletion ---------------------------------------------------------------------------------------------
reset role;
delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
select ok(
  not exists (select 1 from private.season_results where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from private.competition_results where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from private.territory_skins where owner_id = '11111111-1111-4111-8111-111111111111'),
  'deleting an account removes its placings and skin'
);

select * from finish();
rollback;
