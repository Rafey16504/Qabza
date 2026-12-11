-- Notifications (step 28): settings, devices, the in-app list fed by captures and progress checks, and which pushes
-- are due (batching, daily cap, gap, quiet hours). Alice walked a street yesterday; Bob walks part of it now and takes
-- some of her land; Carol never turns anything on.
begin;
select plan(58);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.my_notifications(bigint, integer)', 'execute')
    and not has_function_privilege('anon', 'public.unread_notifications()', 'execute')
    and not has_function_privilege('anon', 'public.mark_notifications_read(bigint[])', 'execute')
    and not has_function_privilege('anon', 'public.set_notification_settings(boolean, boolean, boolean)', 'execute')
    and not has_function_privilege('anon', 'public.set_quiet_hours(boolean)', 'execute')
    and not has_function_privilege('anon', 'public.register_push_token(text, text)', 'execute')
    and not has_function_privilege('anon', 'public.unregister_push_token(text)', 'execute'),
  'anon runs none of the notification RPCs'
);
select ok(
  has_function_privilege('authenticated', 'public.my_notifications(bigint, integer)', 'execute')
    and has_function_privilege('authenticated', 'public.register_push_token(text, text)', 'execute')
    and has_function_privilege('authenticated', 'public.set_quiet_hours(boolean)', 'execute')
    and has_function_privilege('authenticated', 'public.set_notification_settings(boolean, boolean, boolean)', 'execute'),
  'signed-in players run them'
);
select ok(
  not has_table_privilege('authenticated', 'public.notifications', 'select')
    and not has_table_privilege('authenticated', 'public.notifications', 'update')
    and not has_table_privilege('authenticated', 'public.push_tokens', 'select')
    and not has_table_privilege('authenticated', 'public.push_tokens', 'insert')
    and not has_table_privilege('authenticated', 'public.notification_settings', 'insert')
    and not has_table_privilege('authenticated', 'public.notification_settings', 'update')
    and not has_table_privilege('anon', 'public.notification_settings', 'select'),
  'clients write nothing directly and read no tokens or rows'
);
select ok(
  not has_function_privilege('authenticated', 'private.run_notifications()', 'execute')
    and not has_function_privilege('authenticated', 'private.send_pushes(timestamptz)', 'execute')
    and not has_function_privilege('authenticated', 'private.due_pushes(timestamptz)', 'execute')
    and not has_function_privilege('authenticated', 'private.check_progress(uuid)', 'execute')
    and not has_table_privilege('authenticated', 'private.notification_config', 'select'),
  'clients cannot run the sender or read its tuning'
);
select isnt_empty($$ select 1 from cron.job where jobname = 'notifications' $$, 'the sender runs on cron');

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'carol@example.test');
update public.profiles set display_name = 'Alice' where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set display_name = 'Bob' where id = '22222222-2222-4222-8222-222222222222';
update public.profiles set display_name = 'Carol' where id = '33333333-3333-4333-8333-333333333333';
-- Never sent anywhere: the test rolls back before pg_net reads its queue.
update private.notification_config set push_url = 'http://127.0.0.1:9/push';

-- Every assertion is scoped to these players: the local DB has real data and pg_cron commits while tests run.
create temporary table players (id uuid primary key);
insert into players values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333');
create temporary table acts (name text primary key, id uuid);
create temporary table ids (name text primary key, id bigint);
grant select, insert on acts, ids, players to authenticated;

create function pg_temp.at(p_lat double precision, p_lng double precision, p_east_m double precision)
returns extensions.geography
language sql
as $$
  select extensions.st_project(extensions.st_point(p_lng, p_lat, 4326)::extensions.geography, p_east_m, radians(90));
$$;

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

-- Capture, then what the worker records afterwards (the insert fires the notification trigger).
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

-- Today's noon and 23:00 in Pakistan: outside and inside quiet hours, whatever time the test runs.
create function pg_temp.pk(p_time time) returns timestamptz language sql as $$
  select ((now() at time zone 'Asia/Karachi')::date + p_time) at time zone 'Asia/Karachi'
$$;

select pg_temp.walk('alice', '11111111-1111-4111-8111-111111111111', 31.45, 74.3, 200, '1 day');
select pg_temp.walk('bob', '22222222-2222-4222-8222-222222222222', 31.45, 74.3, 70, '1 minute');
select pg_temp.capture('alice');
select pg_temp.capture('bob');

-- Producers ----------------------------------------------------------------------------------------------------
select results_eq(
  $$ select owner_id, kind::text from public.notifications where owner_id in (select id from players) order by id $$,
  $$ values ('11111111-1111-4111-8111-111111111111'::uuid, 'capture_ready'),
            ('22222222-2222-4222-8222-222222222222'::uuid, 'capture_ready'),
            ('11111111-1111-4111-8111-111111111111'::uuid, 'territory_taken') $$,
  'each capture tells its owner; Bob''s also tells Alice he took her land'
);
select is(
  (select area_m2 from public.notifications where kind = 'territory_taken'),
  (select taken_m2 from public.capture_results where activity_id = pg_temp.id('bob')),
  'Alice''s notice carries the area Bob took'
);
update public.capture_results set status = 'failed' where activity_id = pg_temp.id('bob');
update public.capture_results set status = 'done' where activity_id = pg_temp.id('bob');
select is((select count(*)::integer from public.notifications where owner_id in (select id from players)), 3, 're-running a capture adds nothing');
select results_eq(
  $$ select owner_id from private.progress_checks where owner_id in (select id from players) order by owner_id $$,
  $$ values ('11111111-1111-4111-8111-111111111111'::uuid), ('22222222-2222-4222-8222-222222222222'::uuid) $$,
  'both players are queued for a progress check'
);

select private.run_notifications();
select is_empty($$ select 1 from private.progress_checks where owner_id in (select id from players) $$, 'the sender drains the checks');
select results_eq(
  $$ select owner_id, badge_id from public.notifications where kind = 'badge_earned' and owner_id in (select id from players) order by owner_id $$,
  $$ values ('11111111-1111-4111-8111-111111111111'::uuid, 'first_activity'),
            ('22222222-2222-4222-8222-222222222222'::uuid, 'first_activity') $$,
  'a first earning activity announces the first badge'
);
select private.check_progress('22222222-2222-4222-8222-222222222222');
select is((select count(*)::integer from public.notifications where kind = 'badge_earned' and owner_id in (select id from players)), 2,
  'a badge is announced once');
update private.progress_seen set level = 0 where owner_id = '22222222-2222-4222-8222-222222222222';
select private.check_progress('22222222-2222-4222-8222-222222222222');
select results_eq(
  $$ select level from public.notifications where kind = 'level_up' and owner_id in (select id from players) $$,
  $$ select level from private.progress_seen where owner_id = '22222222-2222-4222-8222-222222222222' $$,
  'a higher level than last seen is announced'
);
select is(current_setting('request.jwt.claims', true), '', 'checks leave the session claims as they were');
-- No one had turned anything on, so the run above marked every push 'off'; start the push checks from pending.
update public.notifications set push_state = 'pending';

-- Settings -----------------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select is_empty($$ select territory_taken, capture_ready, progress from public.notification_settings $$, 'everything starts off (no row)');
select public.set_notification_settings(true, false, false);
select results_eq(
  $$ select territory_taken, capture_ready, progress from public.notification_settings $$,
  $$ values (true, false, false) $$,
  'Alice turns on "territory taken" only'
);
select throws_ok($$ select public.set_notification_settings(true, null, false) $$, '22023', null,
  'every type needs a value');
select is((select quiet_hours from public.notification_settings), false, 'quiet hours start off');
select public.set_quiet_hours(true);
select results_eq(
  $$ select territory_taken, capture_ready, progress, quiet_hours from public.notification_settings $$,
  $$ values (true, false, false, true) $$,
  'turning quiet hours on leaves the push types alone'
);
select public.set_notification_settings(true, false, false);
select is((select quiet_hours from public.notification_settings), true,
  'saving the types (installed builds) leaves quiet hours alone');
select is((public.export_my_data() -> 'notification_settings' ->> 'quiet_hours')::boolean, true,
  'the export includes quiet hours');
select throws_ok($$ select public.set_quiet_hours(null) $$, '22023', null, 'quiet hours need a value');
select public.set_quiet_hours(false);
select is(
  (public.export_my_data() -> 'notification_settings' ->> 'territory_taken')::boolean, true,
  'the export includes the settings'
);
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select is_empty($$ select territory_taken, capture_ready, progress from public.notification_settings $$, 'Bob cannot see Alice''s settings');
select public.set_notification_settings(false, true, true);

-- Devices ------------------------------------------------------------------------------------------------------
select throws_ok($$ select public.register_push_token('not-a-token', 'android') $$, '22023', null,
  'a malformed token is refused');
select throws_ok($$ select public.register_push_token('ExponentPushToken[abc]', 'web') $$, '22023', null,
  'an unknown platform is refused');
select public.register_push_token('ExponentPushToken[shared-phone]', 'android');
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select public.register_push_token('ExponentPushToken[shared-phone]', 'android');
select public.register_push_token('ExponentPushToken[alice-1]', 'android');
select public.unregister_push_token('ExponentPushToken[nobody]');
reset role;
select results_eq(
  $$ select token, owner_id from public.push_tokens where owner_id in (select id from players) order by token $$,
  $$ values ('ExponentPushToken[alice-1]', '11111111-1111-4111-8111-111111111111'::uuid),
            ('ExponentPushToken[shared-phone]', '11111111-1111-4111-8111-111111111111'::uuid) $$,
  'a phone''s token moves to whoever signed in last'
);
set local role authenticated;
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select public.unregister_push_token('ExponentPushToken[alice-1]');
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select public.register_push_token('ExponentPushToken[alice-' || i || ']', 'ios') from generate_series(2, 6) i;
reset role;
select is((select count(*)::integer from public.push_tokens where owner_id in (select id from players)), 5, 'Bob cannot remove Alice''s token; 5 devices at most');
select ok(not exists (select 1 from public.push_tokens where token = 'ExponentPushToken[shared-phone]'),
  'the oldest device goes first');

-- The list -----------------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select results_eq(
  $$ select kind::text, actor_name, activity_id is null, read from public.my_notifications() $$,
  $$ values ('badge_earned', null::text, true, false), ('territory_taken', 'Bob', true, false),
            ('capture_ready', null, false, false) $$,
  'Alice''s list: newest first, the taker''s name but never his activity'
);
select is(public.unread_notifications(), 3, 'three unread');
insert into ids select 'alice_taken', id from public.my_notifications() where kind = 'territory_taken';
select results_eq(
  $$ select kind::text from public.my_notifications(before_id := (select id from ids where name = 'alice_taken')) $$,
  $$ values ('capture_ready') $$,
  'pages continue before the last id'
);
select is(public.mark_notifications_read(array[(select id from ids where name = 'alice_taken')]), 1, 'mark one read');
select is(public.unread_notifications(), 2, 'two unread left');
select throws_ok($$ select public.mark_notifications_read(array(select generate_series(1, 101)::bigint)) $$, '22023',
  null, 'at most 100 ids at once');
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select is(public.mark_notifications_read(array(select id from ids)), 0,
  'Bob cannot mark Alice''s notifications (or see them)');
select ok((select activity_id = pg_temp.id('bob') from public.my_notifications() where kind = 'capture_ready'),
  'his own capture_ready links his activity');

-- Due pushes ---------------------------------------------------------------------------------------------------
reset role;
select results_eq(
  $$ select owner_id, kind::text, body from private.due_pushes(pg_temp.pk('12:00')) where owner_id in (select id from players) order by owner_id, kind $$,
  $$ values ('11111111-1111-4111-8111-111111111111'::uuid, 'territory_taken',
             'Bob took ' || private.format_area((select area_m2 from public.notifications
                                                  where kind = 'territory_taken')) || ' of your land.') $$,
  'only Alice''s type that is on and has a device is due; Bob has no device'
);
select pg_temp.as_user('22222222-2222-4222-8222-222222222222');
select public.register_push_token('ExponentPushToken[bob]', 'android');
select results_eq(
  $$ select owner_id, kind::text, title from private.due_pushes(pg_temp.pk('23:00')) where owner_id in (select id from players) order by owner_id, kind, title $$,
  $$ select owner_id, kind::text, title from private.due_pushes(pg_temp.pk('12:00')) where owner_id in (select id from players) order by owner_id, kind, title $$,
  'with quiet hours off everything due goes out at night too'
);
select public.set_quiet_hours(true);
select results_eq(
  $$ select owner_id, kind::text from private.due_pushes(pg_temp.pk('23:00')) where owner_id in (select id from players) order by owner_id, kind $$,
  $$ values ('11111111-1111-4111-8111-111111111111'::uuid, 'territory_taken'),
            ('22222222-2222-4222-8222-222222222222'::uuid, 'capture_ready') $$,
  'Bob''s quiet hours hold all of his but capture ready, and none of Alice''s'
);
select pg_temp.as_user('11111111-1111-4111-8111-111111111111');
select public.set_quiet_hours(true);
select is_empty(
  $$ select 1 from private.due_pushes(pg_temp.pk('23:00')) where kind = 'territory_taken' and owner_id in (select id from players) $$,
  'Alice''s quiet hours hold territory taken'
);
select isnt_empty(
  $$ select 1 from private.due_pushes(pg_temp.pk('08:00')) where kind = 'territory_taken' and owner_id in (select id from players) $$,
  'and it goes out when they end'
);
select ok(
  (select data = jsonb_build_object('kind', 'capture_ready', 'activityId', pg_temp.id('bob'))
     from private.due_pushes(pg_temp.pk('12:00')) where kind = 'capture_ready'),
  'capture ready carries the player''s own activity id, nothing else'
);
select ok(
  not exists (select 1 from private.due_pushes(pg_temp.pk('12:00')) d
               where d.data ?| array['lat', 'lng', 'route', 'cx', 'cy']),
  'no location in any payload'
);

insert into private.push_log (owner_id, kind, sent_at)
values ('11111111-1111-4111-8111-111111111111', 'territory_taken', pg_temp.pk('11:30'));
select is_empty(
  $$ select 1 from private.due_pushes(pg_temp.pk('12:00')) where kind = 'territory_taken' and owner_id in (select id from players) $$,
  'territory taken waits an hour after the last one'
);
select isnt_empty(
  $$ select 1 from private.due_pushes(pg_temp.pk('12:31')) where kind = 'territory_taken' and owner_id in (select id from players) $$,
  'and goes once the hour has passed'
);
insert into private.push_log (owner_id, kind, sent_at)
select '11111111-1111-4111-8111-111111111111', 'territory_taken', pg_temp.pk('09:00') + i * interval '1 minute'
  from generate_series(1, 4) i;
select is_empty(
  $$ select 1 from private.due_pushes(pg_temp.pk('15:00')) where kind = 'territory_taken' and owner_id in (select id from players) $$,
  'at most five a day'
);
delete from private.push_log where owner_id in (select id from players);

-- A second taker batches into one push.
select pg_temp.walk('carol', '33333333-3333-4333-8333-333333333333', 31.45, 74.3016, 50, '30 seconds');
select pg_temp.capture('carol');
select results_eq(
  $$ select cardinality(notification_ids), body like '% and 1 other player took % of your land.'
       from private.due_pushes(pg_temp.pk('12:00')) where kind = 'territory_taken' and owner_id in (select id from players) $$,
  $$ values (2, true) $$,
  'everything taken since the last push goes in one push'
);

-- Sending ------------------------------------------------------------------------------------------------------
create temporary table ours as
  select token from public.push_tokens where owner_id in (select id from players);
select private.send_pushes(pg_temp.pk('12:00'));
create temporary table our_requests as
  select distinct r.request_id from private.push_requests r, unnest(r.tokens) t (token) where t.token in (select token from ours);
select is(
  (select count(*)::integer from private.push_requests r, unnest(r.tokens) t (token)
    where t.token in (select token from ours)),
  8,
  'Alice''s push to her five devices and Bob''s three'
);
select ok(
  (select bool_and(q.url = 'http://127.0.0.1:9/push')
     from net.http_request_queue q join our_requests o on o.request_id = q.id),
  'each request goes to the configured push service'
);
select ok(
  (select bool_and(jsonb_array_length(convert_from(q.body, 'UTF8')::jsonb) = cardinality(r.tokens))
     from net.http_request_queue q join private.push_requests r on r.request_id = q.id
     join our_requests o on o.request_id = q.id),
  'each request carries one message per token'
);
select is(
  (select count(*)::integer from public.notifications where push_state = 'sent' and owner_id in (select id from players)),
  5,
  'the pushed notifications are marked sent'
);
select ok(
  (select bool_and(push_state = 'off') from public.notifications
    where owner_id = '33333333-3333-4333-8333-333333333333'),
  'Carol turned nothing on: hers are never pushed'
);
select private.send_pushes(pg_temp.pk('12:00'));
select is(
  (select count(*)::integer from private.push_requests r, unnest(r.tokens) t (token)
    where t.token in (select token from ours)),
  8,
  'nothing is sent twice'
);

-- Expo's answer removes an uninstalled app's token.
-- The first message's token is gone; the rest were accepted.
insert into net._http_response (id, status_code, content_type, content)
select r.request_id, 200, 'application/json',
       '{"data":[{"status":"error","details":{"error":"DeviceNotRegistered"}}'
         || repeat(',{"status":"ok","id":"x"}', cardinality(r.tokens) - 1) || ']}'
  from private.push_requests r join our_requests o on o.request_id = r.request_id;
select private.read_push_responses();
select is((select count(*)::integer from public.push_tokens where owner_id in (select id from players)), 5, 'a DeviceNotRegistered token is removed');
select is_empty($$ select 1 from private.push_requests r join our_requests o on o.request_id = r.request_id $$,
  'answered requests are forgotten');

-- A player who only turned quiet hours on gets no pushes.
select pg_temp.as_user('33333333-3333-4333-8333-333333333333');
select public.set_quiet_hours(true);
select public.register_push_token('ExponentPushToken[carol]', 'android');
update public.notifications set push_state = 'pending' where owner_id = '33333333-3333-4333-8333-333333333333';
select is_empty(
  $$ select 1 from private.due_pushes(pg_temp.pk('12:00')) where owner_id = '33333333-3333-4333-8333-333333333333' $$,
  'quiet hours alone turn no push on'
);

-- Account deletion ---------------------------------------------------------------------------------------------
delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
select ok(
  not exists (select 1 from public.notifications where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from public.push_tokens where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from public.notification_settings where owner_id = '11111111-1111-4111-8111-111111111111')
    and not exists (select 1 from private.progress_seen where owner_id = '11111111-1111-4111-8111-111111111111'),
  'deleting an account removes its notifications, devices, settings and progress state'
);

select * from finish();
rollback;
