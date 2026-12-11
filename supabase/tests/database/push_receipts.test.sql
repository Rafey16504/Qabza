-- Delivery receipts: a phone that uninstalled Qabza is reported only in Expo's receipt, ~15 minutes after the push.
-- Alice has five phones; everything runs through private.check_push_receipts with a chosen "now".
begin;
select plan(19);

select ok(
  (select relrowsecurity from pg_class where oid = 'private.push_receipts'::regclass)
    and not has_table_privilege('authenticated', 'private.push_receipts', 'select')
    and not has_table_privilege('anon', 'private.push_receipts', 'select'),
  'clients cannot read receipts waiting to be read'
);
select ok(
  not has_function_privilege('authenticated', 'private.check_push_receipts(timestamptz)', 'execute')
    and not has_function_privilege('anon', 'private.check_push_receipts(timestamptz)', 'execute')
    and not has_function_privilege('authenticated', 'private.read_push_responses()', 'execute')
    and not has_function_privilege('authenticated', 'private.run_notifications()', 'execute'),
  'clients cannot run the receipt check'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
-- Other rows (the local DB has real data) would join the counts; the test rolls back.
delete from private.push_requests;
delete from private.push_receipts;
update public.notifications set push_state = 'off' where push_state = 'pending';
delete from private.progress_checks;
-- Never sent anywhere: the test rolls back before pg_net reads its queue.
update private.notification_config
   set push_url = 'http://127.0.0.1:9/push', receipts_url = 'http://127.0.0.1:9/receipts';
insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');
insert into public.push_tokens (token, owner_id, platform, updated_at)
select 'ExponentPushToken[' || t.name || ']', '11111111-1111-4111-8111-111111111111', 'android',
       now() - interval '2 days'
  from unnest(array['kept', 'gone', 'back', 'refused', 'slow']) as t (name);
create function pg_temp.tokens() returns text language sql as $$
  select string_agg(substring(token from '\[(.*)\]'), ',' order by token) from public.push_tokens
   where owner_id = '11111111-1111-4111-8111-111111111111';
$$;
create function pg_temp.answer(p_status integer, p_content text) returns void language sql as $$
  insert into net._http_response (id, status_code, content_type, content)
  select request_id, p_status, 'application/json', p_content from private.push_receipts where request_id is not null;
$$;

-- Tickets ------------------------------------------------------------------------------------------------------
insert into private.push_requests (request_id, tokens, created_at) values
  (-1, array['ExponentPushToken[refused]', 'ExponentPushToken[kept]', 'ExponentPushToken[gone]',
             'ExponentPushToken[back]', 'ExponentPushToken[slow]'], now() - interval '1 minute');
insert into net._http_response (id, status_code, content_type, content) values
  (-1, 200, 'application/json',
   '{"data":[{"status":"error","details":{"error":"DeviceNotRegistered"}},{"status":"ok","id":"t-kept"},
     {"status":"ok","id":"t-gone"},{"status":"ok","id":"t-back"},{"status":"ok","id":"t-slow"}]}');
select is(private.run_notifications(), 0, 'the pass reads the tickets and has nothing to send');
select is(pg_temp.tokens(), 'back,gone,kept,slow', 'a token refused at once still goes at once');
select results_eq(
  $$ select ticket_ids, tokens[2], sent_at = now() - interval '1 minute', request_id is null from private.push_receipts $$,
  $$ values (array['t-kept', 't-gone', 't-back', 't-slow'], 'ExponentPushToken[gone]', true, true) $$,
  'accepted tickets wait for their receipts, each beside its token'
);
select is_empty($$ select 1 from private.push_requests $$, 'the answered send is forgotten');

-- Not due yet: nothing is written ------------------------------------------------------------------------------
create temporary table before as select ctid as place, xmin::text as version from private.push_receipts;
select private.check_push_receipts(now() + interval '14 minutes');
select results_eq($$ select ctid, xmin::text from private.push_receipts $$, $$ select place, version from before $$,
  'a pass before the receipts are due writes nothing');

-- Due: one request with every ticket ---------------------------------------------------------------------------
select private.check_push_receipts(now() + interval '15 minutes');
select results_eq(
  $$ select q.url, convert_from(q.body, 'UTF8')::jsonb
       from net.http_request_queue q join private.push_receipts r on r.request_id = q.id $$,
  $$ values ('http://127.0.0.1:9/receipts', '{"ids": ["t-kept", "t-gone", "t-back", "t-slow"]}'::jsonb) $$,
  'then one request asks for all of them'
);
create temporary table asked as select ctid as place, request_id from private.push_receipts;
select private.check_push_receipts(now() + interval '16 minutes');
select results_eq($$ select ctid, request_id from private.push_receipts $$, $$ select place, request_id from asked $$,
  'waiting for the answer writes nothing and asks nothing more');

-- Failures are asked again -------------------------------------------------------------------------------------
select pg_temp.answer(503, 'busy');
select private.check_push_receipts(now() + interval '17 minutes');
select results_eq(
  $$ select request_id is null, ask_after = now() + interval '32 minutes' from private.push_receipts $$,
  $$ values (true, true) $$, 'a failed request waits and is asked again');
select is(pg_temp.tokens(), 'back,gone,kept,slow', 'and removes no token');
select private.check_push_receipts(now() + interval '32 minutes');
select isnt((select request_id from private.push_receipts), null, 'the second request goes out');
select pg_temp.answer(200, '{"errors":[{"code":"X"}]}');
select private.check_push_receipts(now() + interval '33 minutes');
select is((select request_id from private.push_receipts), null, 'an answer without receipts counts as a failure');
select private.check_push_receipts(now() + interval '48 minutes');

-- Receipts -----------------------------------------------------------------------------------------------------
-- The phone "back" was set up again after the send, and registered the same token.
update public.push_tokens set updated_at = now() where token = 'ExponentPushToken[back]';
select pg_temp.answer(200,
  '{"data":{"t-kept":{"status":"ok"},
            "t-gone":{"status":"error","details":{"error":"DeviceNotRegistered"}},
            "t-back":{"status":"error","details":{"error":"DeviceNotRegistered"}}}}');
select private.check_push_receipts(now() + interval '49 minutes');
select is(pg_temp.tokens(), 'back,kept,slow',
  'the uninstalled phone''s token goes; delivered, re-registered and unreported ones stay');
select is_empty($$ select 1 from private.push_receipts $$, 'read receipts are forgotten');

-- Other errors and old rows ------------------------------------------------------------------------------------
insert into private.push_receipts (ticket_ids, tokens, sent_at, ask_after, request_id) values
  (array['t-kept'], array['ExponentPushToken[kept]'], now(), now(), -2);
insert into net._http_response (id, status_code, content_type, content) values
  (-2, 200, 'application/json', '{"data":{"t-kept":{"status":"error","details":{"error":"MessageRateExceeded"}}}}');
select private.check_push_receipts();
select is(pg_temp.tokens(), 'back,kept,slow', 'any other delivery error keeps the token');
insert into private.push_receipts (ticket_ids, tokens, sent_at, ask_after) values
  (array['t-slow'], array['ExponentPushToken[slow]'], now() - interval '23 hours', now() - interval '22 hours');
select private.check_push_receipts();
select is_empty($$ select 1 from private.push_receipts $$, 'receipts Expo no longer keeps are given up on');

-- Nothing waiting ----------------------------------------------------------------------------------------------
select is(private.run_notifications(), 0, 'an idle pass sends nothing');
select is_empty($$ select 1 from private.push_receipts $$, 'and leaves nothing behind');

select * from finish();
rollback;
