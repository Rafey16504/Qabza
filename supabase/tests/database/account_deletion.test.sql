-- public.delete_account(): a player deletes their own account; nobody else's, and never anonymously.
begin;
select plan(27);

select ok(
  (select prosecdef = false from pg_proc where oid = 'public.delete_account()'::regprocedure),
  'public RPC is security invoker'
);
select ok(
  (select prosecdef and proconfig @> array['search_path=""']
     from pg_proc where oid = 'private.delete_current_user()'::regprocedure),
  'private helper is security definer with an empty search_path'
);
select ok(
  not has_function_privilege('anon', 'public.delete_account()', 'execute')
    and not has_function_privilege('anon', 'private.delete_current_user()', 'execute'),
  'anon cannot call either function'
);
select ok(
  has_function_privilege('authenticated', 'public.delete_account()', 'execute'),
  'authenticated can call the RPC'
);
select ok(
  not has_function_privilege('authenticated', 'private.handle_new_user()', 'execute')
    and not exists (
      select 1 from information_schema.role_table_grants
      where table_schema = 'private' and grantee in ('anon', 'authenticated')
    ),
  'private schema exposes no other functions or tables to clients'
);

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

-- No JWT: authenticated role without a sub must not delete anything.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok(
  'select public.delete_account()',
  '42501',
  'not signed in',
  'a caller without a user id is rejected'
);
reset role;

set local role anon;
select throws_ok(
  'select public.delete_account()',
  '42501',
  null,
  'anon cannot delete an account'
);
reset role;

-- Alice deletes her account.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$select public.upload_activity('aaaaaaaa-0000-4000-8000-0000000000d1', 'walk', 1764500000000, 1764500300000,
      '[{"tsMs": 1764500001000, "lat": 31.5, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0},
        {"tsMs": 1764500002000, "lat": 31.501, "lng": 74.3, "accuracyM": 5, "speedMps": 1, "segment": 0}]')$$,
  'the player has an uploaded activity'
);
reset role;
-- ...and captured territory from it (written as the capture worker would).
insert into public.cells (cx, cy, owner_id, activity_id, captured_at)
select 1, 1, a.owner_id, a.id, a.ended_at from public.activities a
 where a.owner_id = '11111111-1111-4111-8111-111111111111';
insert into private.activity_captures (activity_id, cx, cy, outcome)
select a.id, 1, 1, 'captured' from public.activities a
 where a.owner_id = '11111111-1111-4111-8111-111111111111';
insert into public.capture_results (activity_id, owner_id, status)
select a.id, a.owner_id, 'done' from public.activities a
 where a.owner_id = '11111111-1111-4111-8111-111111111111';
select private.rebuild_territory_tiles(array[0], array[0]);
select isnt_empty(
  $$select 1 from private.area_held_bests where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'a capture result records their most area held'
);
insert into public.privacy_zones (owner_id, lat, lng, radius_m)
values ('11111111-1111-4111-8111-111111111111', -40, 10, 100);
insert into public.routes (owner_id, name, activity_type, snapped, path, distance_m, loop_closed)
values ('11111111-1111-4111-8111-111111111111', 'Canal', 'walk', false,
        'SRID=4326;MULTILINESTRING((74.3 31.5, 74.31 31.5))', 0, false);
insert into public.friendships (requester_id, addressee_id)
values ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111');
insert into private.friend_codes (owner_id, code) values ('11111111-1111-4111-8111-111111111111', 'ABCDEFGH');
insert into private.season_results (starts_at, owner_id, rank, area_m2)
values ('2026-10-31 19:00+00', '11111111-1111-4111-8111-111111111111', 1, 100);
insert into private.competition_results (starts_at, region_id, owner_id, rank, area_m2)
values ('2026-11-22 19:00+00', 'lahore', '11111111-1111-4111-8111-111111111111', 1, 100);
insert into private.territory_skins (owner_id, skin_id) values ('11111111-1111-4111-8111-111111111111', 'jaali');
insert into public.notification_settings (owner_id, territory_taken) values ('11111111-1111-4111-8111-111111111111', true);
insert into public.feed_settings (owner_id, public) values ('11111111-1111-4111-8111-111111111111', true);
insert into public.push_tokens (token, owner_id, platform)
values ('ExponentPushToken[deleted-player]', '11111111-1111-4111-8111-111111111111', 'android');
insert into public.notifications (owner_id, kind, level) values ('11111111-1111-4111-8111-111111111111', 'level_up', 2);
-- Bob's notice that the deleted player took his land goes with their activity.
insert into public.notifications (owner_id, kind, activity_id, area_m2)
select '22222222-2222-4222-8222-222222222222', 'territory_taken', a.id, 100
  from public.activities a where a.owner_id = '11111111-1111-4111-8111-111111111111' limit 1;
insert into private.push_log (owner_id, kind) values ('11111111-1111-4111-8111-111111111111', 'level_up');
insert into private.progress_seen (owner_id, level) values ('11111111-1111-4111-8111-111111111111', 2)
on conflict (owner_id) do nothing;
insert into private.progress_checks (owner_id) values ('11111111-1111-4111-8111-111111111111') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok('select public.delete_account()', 'a signed-in player can delete their account');
select is_empty('select 1 from public.profiles', 'their profile is no longer visible');
-- Calling again is harmless (idempotent): the user is already gone.
select lives_ok('select public.delete_account()', 'deleting again is a no-op');
reset role;

select is_empty(
  $$select 1 from auth.users where id = '11111111-1111-4111-8111-111111111111'$$,
  'the auth user is deleted'
);
select is_empty(
  $$select 1 from public.profiles where id = '11111111-1111-4111-8111-111111111111'$$,
  'their profile is deleted by the cascade'
);
select is_empty(
  $$select 1 from public.activities where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'their activities and trails are deleted by the cascade'
);
select is_empty(
  $$select 1 from public.cells where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'their cells are released by the cascade'
);
select is_empty(
  $$select 1 from private.activity_captures where cx = 1 and cy = 1$$,
  'their capture records are deleted by the cascade'
);
select is_empty(
  $$select 1 from private.territories where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'their territory shapes are deleted by the cascade'
);
select is_empty(
  $$select 1 from public.privacy_zones where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'their privacy zones are deleted by the cascade'
);
select is_empty(
  $$select 1 from public.routes where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'their planned routes are deleted by the cascade'
);
select is_empty(
  $$select 1 from public.capture_results where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'their capture results are deleted by the cascade'
);
select is_empty(
  $$select 1 from private.area_held_bests where owner_id = '11111111-1111-4111-8111-111111111111'$$,
  'their most-area-held best is deleted by the cascade'
);
select is_empty(
  $$select 1 from private.capture_jobs j
     where not exists (select 1 from public.activities a where a.id = j.activity_id)$$,
  'their queued capture jobs are deleted by the cascade'
);
select ok(
  not exists (select 1 from public.friendships where '11111111-1111-4111-8111-111111111111' in (requester_id, addressee_id))
    and not exists (select 1 from private.friend_codes where owner_id = '11111111-1111-4111-8111-111111111111'),
  'their friendships (both ways) and friend code are deleted by the cascade'
);
select ok(
  not exists (select 1 from private.season_results where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from private.competition_results where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from private.territory_skins where owner_id = '11111111-1111-4111-8111-111111111111'),
  'their season and competition placings and territory skin are deleted by the cascade'
);
select ok(
  not exists (select 1 from public.notification_settings where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from public.push_tokens where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from public.notifications where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from public.notifications where owner_id = '22222222-2222-4222-8222-222222222222'
                       and kind = 'territory_taken')
    and not exists (select 1 from private.push_log where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from private.progress_seen where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from private.progress_checks where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from public.feed_settings where owner_id = '11111111-1111-4111-8111-111111111111'),
  'their notifications, devices, settings, feed setting and progress state (and notices about their activities) are deleted'
);
select isnt_empty(
  $$select 1 from auth.users u join public.profiles p on p.id = u.id
    where u.id = '22222222-2222-4222-8222-222222222222'$$,
  'other players are untouched'
);

select * from finish();
rollback;
