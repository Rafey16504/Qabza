-- Feed (UI rework R3): friends always see each other's finished activities; "everyone" adds players who opted in.
-- Alice and Bob are friends. Carol opted in to the public feed; Dave didn't. Dave also has a flagged walk, Bob an old
-- one (40 days) and an unprocessed one.
begin;
select plan(19);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.feed(text, text, text, integer)', 'execute')
    and not has_function_privilege('anon', 'public.set_feed_public(boolean)', 'execute'),
  'anon runs neither feed RPC'
);
select ok(
  has_function_privilege('authenticated', 'public.feed(text, text, text, integer)', 'execute')
    and has_function_privilege('authenticated', 'public.set_feed_public(boolean)', 'execute'),
  'signed-in players run them'
);
select ok(
  not has_table_privilege('authenticated', 'public.feed_settings', 'insert')
    and not has_table_privilege('authenticated', 'public.feed_settings', 'update')
    and not has_table_privilege('anon', 'public.feed_settings', 'select')
    and not has_table_privilege('authenticated', 'private.feed_config', 'select'),
  'the opt-in is written only by its RPC; tuning stays private'
);
select is(
  (select array_agg(attname::text order by attnum) from pg_attribute
    where attrelid = 'public.feed_settings'::regclass and attnum > 0 and not attisdropped),
  array['owner_id', 'public', 'updated_at'],
  'feed_settings holds only the opt-in'
);
select ok(
  not exists (
    select 1 from information_schema.routines r
      join information_schema.parameters p on p.specific_name = r.specific_name
     where r.routine_schema = 'public' and r.routine_name = 'feed' and p.parameter_mode = 'OUT'
       and p.parameter_name in ('id', 'activity_id', 'owner_id', 'player_id', 'route', 'note', 'ended_at')
  ),
  'feed rows carry no ids, routes, notes or exact times'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.test'),
  ('44444444-4444-4444-8444-444444444444', 'dave@example.test');
update public.profiles set display_name = 'Alice' where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set display_name = 'Bob' where id = '22222222-2222-4222-8222-222222222222';
update public.profiles set display_name = 'Carol 100%' where id = '33333333-3333-4333-8333-333333333333';
update public.profiles set display_name = 'Dave' where id = '44444444-4444-4444-8444-444444444444';
insert into public.friendships (requester_id, addressee_id, status, accepted_at)
values ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'accepted', now());

-- A finished activity (status and capture result set directly; capture itself is tested elsewhere).
create function pg_temp.act(p_owner uuid, p_name text, p_ago interval, p_status public.activity_status,
                            p_flags public.activity_flag[] default '{}')
returns void
language plpgsql
as $$
declare
  t_end timestamptz := now() - p_ago;
  trail extensions.geometry := extensions.st_setsrid(extensions.st_multi(extensions.st_makeline(
    extensions.st_makepointm(74.3, 31.45, extract(epoch from t_end) * 1000 - 60000),
    extensions.st_makepointm(74.301, 31.45, extract(epoch from t_end) * 1000))), 4326);
  new_id uuid;
begin
  insert into public.activities
    (owner_id, client_id, type, name, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  values (p_owner, gen_random_uuid(), 'walk', p_name, t_end - interval '1 minute', t_end, trail::extensions.geography,
          array[5, 5]::real[], 2, 95)
  returning id into new_id;
  update public.activities set status = p_status, flags = p_flags where id = new_id;
  if p_status = 'done' then
    insert into public.capture_results (activity_id, owner_id, status, covered_m2, new_m2, taken_m2)
    values (new_id, p_owner, 'done', 0, 300, 200);
  end if;
end;
$$;

create function pg_temp.as_user(p_id uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

select pg_temp.act('11111111-1111-4111-8111-111111111111', 'Alice canal loop', '1 hour', 'done');
select pg_temp.act('22222222-2222-4222-8222-222222222222', 'Bob morning', '2 hours', 'done');
select pg_temp.act('22222222-2222-4222-8222-222222222222', 'Bob long ago', '40 days', 'done');
select pg_temp.act('22222222-2222-4222-8222-222222222222', 'Bob waiting', '5 minutes', 'pending');
select pg_temp.act('33333333-3333-4333-8333-333333333333', 'Carol park', '3 hours', 'done');
select pg_temp.act('44444444-4444-4444-8444-444444444444', 'Dave walk', '3 hours', 'done');
select pg_temp.act('44444444-4444-4444-8444-444444444444', 'Dave bus', '4 hours', 'done', '{vehicle_speed}');

-- Carol opts in herself.
set local role authenticated;
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select lives_ok($$ select public.set_feed_public(true) $$, 'a player turns on the public feed');
select is((select public from public.feed_settings), true, 'and reads their own setting back');

-- Alice's view -------------------------------------------------------------------------------------------------
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select is(
  (select array_agg(activity_name order by activity_name) from public.feed('friends', 'all')),
  array['Alice canal loop', 'Bob long ago', 'Bob morning'],
  'friends: the caller and accepted friends, finished only'
);
select is(
  (select array_agg(activity_name order by activity_name) from public.feed('everyone', 'all')),
  array['Alice canal loop', 'Bob long ago', 'Bob morning', 'Carol park'],
  'everyone adds players who opted in, never those who did not'
);
select ok(
  not exists (select 1 from public.feed('everyone', 'all') where activity_name = 'Dave bus'),
  'flagged activities never show'
);
select is(
  (select array_agg(activity_name order by activity_name) from public.feed('friends', 'month')),
  array['Alice canal loop', 'Bob morning'],
  'the period filter drops older activities'
);
select is(
  (select array_agg(activity_name) from public.feed('everyone', 'all', 'CANAL')),
  array['Alice canal loop'],
  'search matches activity names, ignoring case'
);
select is(
  (select array_agg(display_name) from public.feed('everyone', 'all', '100%')),
  array['Carol 100%'],
  'search matches player names, wildcards as plain text'
);
select is(
  (select count(*)::integer from public.feed('everyone', 'all', '_')),
  0,
  'a bare _ is a plain underscore, not "any character"'
);
select is(
  (select row(is_me, is_friend, claimed_m2, ended_on is not null)::text
     from public.feed('friends', 'all') where activity_name = 'Bob morning'),
  row(false, true, 500::double precision, true)::text,
  'rows say whose they are, the day and the land claimed (new + taken)'
);
select ok(
  (select bool_and(entry_key ~ '^[0-9a-f]{32}$') from public.feed('everyone', 'all')),
  'rows are keyed by a digest, not the activity id'
);
select throws_ok(
  $$ select * from public.feed('strangers', 'all') $$, '22023', null, 'an unknown scope is refused'
);
select throws_ok(
  $$ select * from public.feed('friends', 'all', null, 100000) $$, '22023', null, 'paging stops at max_offset'
);

-- Account deletion cascades ----------------------------------------------------------------------------------
reset role;
delete from auth.users where id = '33333333-3333-4333-8333-333333333333';
select is(
  (select count(*)::integer from public.feed_settings where owner_id = '33333333-3333-4333-8333-333333333333'),
  0,
  'deleting the account deletes the setting'
);

select * from finish();
rollback;
