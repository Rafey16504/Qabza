-- Social (step 24): friend codes + requests, leaderboards (week / held, all / friends, by place) and avatars readable
-- by every signed-in player. Alice walked in Lahore a month ago; Bob took part of her street this week; Carol walked
-- in Karachi this week; Dave's Karachi walk this week was flagged.
begin;
select plan(41);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.my_friend_code()', 'execute')
    and not has_function_privilege('anon', 'public.request_friend(text)', 'execute')
    and not has_function_privilege('anon', 'public.accept_friend(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.my_friends()', 'execute')
    and not has_function_privilege('anon', 'public.leaderboard(text, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.leaderboard_regions(text)', 'execute'),
  'anon runs none of the social RPCs'
);
select ok(
  has_function_privilege('authenticated', 'public.my_friend_code()', 'execute')
    and has_function_privilege('authenticated', 'public.request_friend(text)', 'execute')
    and has_function_privilege('authenticated', 'public.leaderboard(text, text, text)', 'execute')
    and has_function_privilege('authenticated', 'public.leaderboard_regions(text)', 'execute'),
  'signed-in players run them'
);
select ok(
  not has_table_privilege('authenticated', 'private.friend_codes', 'select')
    and not has_table_privilege('authenticated', 'private.regions', 'select')
    and not has_table_privilege('authenticated', 'private.social_config', 'select')
    and not has_function_privilege('authenticated', 'private.held_cells(integer, integer, integer, integer)', 'execute')
    and not has_function_privilege('authenticated', 'private.week_cells(integer, integer, integer, integer)', 'execute'),
  'clients cannot read codes, places, tuning or raw board helpers'
);
select ok(
  not has_table_privilege('authenticated', 'public.friendships', 'insert')
    and not has_table_privilege('authenticated', 'public.friendships', 'update')
    and not has_table_privilege('anon', 'public.friendships', 'select'),
  'friendships are written only by the RPCs'
);

-- Places -------------------------------------------------------------------------------------------------------
select ok(
  (select bool_and(c.min_cx >= p.min_cx and c.max_cx <= p.max_cx and c.min_cy >= p.min_cy and c.max_cy <= p.max_cy)
     from private.regions c join private.regions p on p.id = c.parent_id),
  'every city lies inside its country'
);
select is(
  (select count(*)::integer from private.regions a join private.regions b on a.id < b.id
    where a.kind = 'city' and b.kind = 'city'
      and a.min_cx <= b.max_cx and b.min_cx <= a.max_cx and a.min_cy <= b.max_cy and b.min_cy <= a.max_cy),
  0,
  'cities do not overlap'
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
  select extensions.st_project(extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_east_m, radians(60));
$$;

-- An activity walking east-north-east (off the grid's rows, so its area follows its length: step 54) `p_steps` fixes of 1.4 m, one a second, ending `p_ago` before now.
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

select pg_temp.walk('alice', '11111111-1111-4111-8111-111111111111', 31.45, 74.3, 200, '30 days');
select pg_temp.walk('bob', '22222222-2222-4222-8222-222222222222', 31.45, 74.3, 70, '1 minute');
select pg_temp.walk('carol', '33333333-3333-4333-8333-333333333333', 24.9, 67.1, 100, '1 minute');
select pg_temp.walk('dave', '44444444-4444-4444-8444-444444444444', 24.95, 67.1, 50, '1 minute');
select pg_temp.walk('eve', '55555555-5555-4555-8555-555555555555', 24.85, 67.1, 100, '30 days');
update public.activities set flags = '{vehicle_speed}' where id = pg_temp.id('dave');
select pg_temp.capture('alice');
select pg_temp.capture('bob');
select pg_temp.capture('carol');
select pg_temp.capture('dave');
select pg_temp.capture('eve');
-- capture_results is owner-read: keep Bob's gain for the week check.
create temporary table bob_gain as
  select new_m2 + taken_m2 as m2 from public.capture_results where activity_id = pg_temp.id('bob');
grant select on bob_gain to authenticated;

-- Friend codes -------------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
insert into codes values ('alice', public.my_friend_code());
select matches((select code from codes where owner = 'alice'), '^[A-HJKMNP-Z2-9]{8}$', 'a code is 8 clear characters');
select is(public.my_friend_code(), (select code from codes where owner = 'alice'), 'the code stays the same');
select is(public.request_friend('NOPE2345'), 'not_found', 'an unknown code finds nobody');
select is(public.request_friend((select code from codes where owner = 'alice')), 'self', 'your own code is refused');

select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
insert into codes values ('bob', public.my_friend_code());
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
insert into codes values ('carol', public.my_friend_code());
select pg_temp.as_user('55555555-5555-4555-8555-555555555555');
insert into codes values ('eve', public.my_friend_code());
select isnt((select code from codes where owner = 'bob'), (select code from codes where owner = 'alice'),
  'each player has their own code');

-- Requests -----------------------------------------------------------------------------------------------------
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select is(public.request_friend(lower((select code from codes where owner = 'bob'))), 'sent',
  'Alice asks Bob (codes ignore case)');
select is(public.request_friend((select code from codes where owner = 'bob')), 'already_sent', 'asking twice is a no-op');
select is(public.request_friend((select code from codes where owner = 'eve')), 'not_found',
  'a player without a name cannot be found');
select results_eq($$ select display_name, state from public.my_friends() $$, $$ values ('Bob', 'outgoing') $$,
  'Alice sees her request to Bob');

select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select is_empty($$ select * from public.friendships $$, 'Carol cannot see Alice and Bob''s request');
select is(public.accept_friend('11111111-1111-4111-8111-111111111111'), false,
  'Carol cannot accept a request sent to Bob');
select throws_ok(
  $$ insert into public.friendships (requester_id, addressee_id)
     values ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111') $$,
  '42501', null, 'friendships cannot be inserted directly'
);

select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select results_eq($$ select display_name, state from public.my_friends() $$, $$ values ('Alice', 'incoming') $$,
  'Bob sees Alice''s request');
select is(public.accept_friend('11111111-1111-4111-8111-111111111111'), true, 'Bob accepts');
select results_eq($$ select display_name, state from public.my_friends() $$, $$ values ('Alice', 'friend') $$,
  'Alice is Bob''s friend');
select is(public.request_friend((select code from codes where owner = 'alice')), 'already_friends',
  'friends cannot ask again');

select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select is(public.request_friend((select code from codes where owner = 'alice')), 'sent', 'Carol asks Alice');
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select is(public.request_friend((select code from codes where owner = 'carol')), 'accepted',
  'entering the code of someone who asked you accepts');
select pg_temp.as_user('44444444-4444-4444-8444-444444444444');
delete from public.friendships;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select is((select count(*)::integer from public.my_friends() where state = 'friend'), 2,
  'another player cannot delete Alice''s friendships');
delete from public.friendships where '33333333-3333-4333-8333-333333333333' in (requester_id, addressee_id);
select results_eq($$ select display_name from public.my_friends() $$, $$ values ('Bob') $$,
  'Alice removes Carol');

-- Leaderboards -------------------------------------------------------------------------------------------------
select results_eq(
  $$ select display_name, is_me from public.leaderboard('held', 'all') order by place $$,
  $$ values ('Alice', true), ('Carol', false), ('Bob', false), ('Dave', false) $$,
  'held: everyone who holds land and has a name (Eve unnamed), most first'
);
select ok(
  (select bool_and(area_m2 > 0 and rank = place) from public.leaderboard('held', 'all')),
  'with the area and a rank'
);
select results_eq(
  $$ select display_name from public.leaderboard('week', 'all') order by place $$,
  $$ values ('Carol'), ('Bob') $$,
  'week: only this week''s unflagged gains (Alice''s walk is old, Dave''s was flagged)'
);
select is(
  (select area_m2 from public.leaderboard('week', 'all') where display_name = 'Bob'),
  (select m2 from bob_gain),
  'the week counts new + taken land'
);
select results_eq(
  $$ select display_name from public.leaderboard('held', 'friends') order by place $$,
  $$ values ('Alice'), ('Bob') $$,
  'friends: the caller and their friends only'
);
select results_eq(
  $$ select display_name from public.leaderboard('held', 'all', 'karachi') order by place $$,
  $$ values ('Carol'), ('Dave') $$,
  'a place counts only land inside it'
);
select is_empty($$ select * from public.leaderboard('week', 'all', 'peshawar') $$, 'an empty place has no rows');
select throws_ok($$ select * from public.leaderboard('month', 'all') $$, '22023', null, 'unknown board refused');
select throws_ok($$ select * from public.leaderboard('held', 'all', 'atlantis') $$, '22023', null,
  'unknown place refused');

select results_eq(
  $$ select region_id, rank, players from public.leaderboard_regions('held') where area_m2 > 0 $$,
  $$ values ('pakistan', 1, 5), ('karachi', 1, 3), ('lahore', 2, 2) $$,
  'places ranked by their players'' land, country first'
);
select is(
  (select area_m2 from public.leaderboard_regions('week') where region_id = 'pakistan'),
  (select sum(area_m2) from public.leaderboard('week', 'all')),
  'a place''s week total matches its players'' gains'
);

reset role;
update private.social_config set leaderboard_size = 1;
set local role authenticated;
select pg_temp.as_user('44444444-4444-4444-8444-444444444444');
select results_eq(
  $$ select place, display_name, is_me from public.leaderboard('held', 'all') $$,
  $$ values (1, 'Alice', false), (4, 'Dave', true) $$,
  'the top rows plus the caller''s own row further down'
);

-- Avatars ------------------------------------------------------------------------------------------------------
reset role;
update private.social_config set leaderboard_size = 50;
insert into storage.objects (bucket_id, name, owner_id)
values ('avatars', '22222222-2222-4222-8222-222222222222/avatar.jpg', '22222222-2222-4222-8222-222222222222');
set local role authenticated;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select results_eq(
  $$ select display_name, avatar_path from public.leaderboard('held', 'friends') order by place $$,
  $$ values ('Alice', null::text), ('Bob', '22222222-2222-4222-8222-222222222222/avatar.jpg') $$,
  'boards carry the picture path when there is one'
);
select isnt_empty(
  $$ select * from storage.objects where bucket_id = 'avatars' $$, 'other players'' pictures are readable'
);

-- Account deletion ---------------------------------------------------------------------------------------------
reset role;
delete from auth.users where id = '22222222-2222-4222-8222-222222222222';
select ok(
  not exists (select 1 from public.friendships where '22222222-2222-4222-8222-222222222222' in (requester_id, addressee_id))
    and not exists (select 1 from private.friend_codes where owner_id = '22222222-2222-4222-8222-222222222222'),
  'deleting an account removes its friendships and code'
);

select * from finish();
rollback;
