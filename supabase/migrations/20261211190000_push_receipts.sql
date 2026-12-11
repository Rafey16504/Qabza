-- Uninstalled phones (Phase B device check): Expo answers a push to one with an "ok" ticket and reports
-- DeviceNotRegistered only in the delivery receipt, about 15 minutes later, so the token stayed for good. This keeps
-- each send's ticket ids until their receipts are read, and removes the tokens those report as gone.
--
-- Cost: one small row per send (up to 100 messages), one request when its receipts are due, then the row is deleted. The minute's
-- notification pass only looks at the table, and writes nothing while it is empty or nothing is due.

alter table private.notification_config
  add column receipts_url text not null default 'https://exp.host/--/api/v2/push/getReceipts',
  -- Expo's advice: receipts are ready 15 minutes after the send.
  add column receipt_delay interval not null default '15 minutes' check (receipt_delay > interval '0'),
  -- Expo keeps receipts a day; past this they are given up on.
  add column receipt_max_age interval not null default '23 hours' check (receipt_max_age > interval '0');

create table private.push_receipts (
  id bigint generated always as identity primary key,
  -- ticket_ids[n] is the send to tokens[n].
  ticket_ids text[] not null check (cardinality(ticket_ids) > 0),
  tokens text[] not null,
  sent_at timestamptz not null,
  ask_after timestamptz not null,
  -- The pg_net request asking for them; null until asked.
  request_id bigint,
  check (cardinality(tokens) = cardinality(ticket_ids))
);

comment on table private.push_receipts is
  'Pushes Expo accepted whose delivery receipts are still to be read (tokens kept a day at most).';

alter table private.push_receipts enable row level security;
revoke all on table private.push_receipts from public, anon, authenticated;

-- As before, plus: accepted tickets are kept so their receipts can be read.
create or replace function private.read_push_responses()
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  with answered as (
    select pr.request_id, pr.tokens, pr.created_at, r.content
      from private.push_requests pr
      join net._http_response r on r.id = pr.request_id
  ), tickets as (
    select a.request_id, a.created_at, a.tokens[t.ord::integer] as token, t.ticket, t.ord
      from answered a,
           lateral jsonb_array_elements(
             case when pg_input_is_valid(a.content, 'jsonb')
                       and jsonb_typeof(a.content::jsonb -> 'data') = 'array'
                  then a.content::jsonb -> 'data' else '[]'::jsonb end
           ) with ordinality as t (ticket, ord)
  ), removed as (
    delete from public.push_tokens pt
     where pt.token in (select t.token from tickets t
                         where t.ticket ->> 'status' = 'error'
                           and t.ticket -> 'details' ->> 'error' = 'DeviceNotRegistered')
  ), accepted as (
    insert into private.push_receipts (ticket_ids, tokens, sent_at, ask_after)
    select array_agg(t.ticket ->> 'id' order by t.ord), array_agg(t.token order by t.ord), t.created_at,
           now() + (select c.receipt_delay from private.notification_config c)
      from tickets t
     where t.ticket ->> 'status' = 'ok' and t.ticket ->> 'id' is not null and t.token is not null
     group by t.request_id, t.created_at
  )
  delete from private.push_requests pr
   where pr.request_id in (select a.request_id from answered a) or pr.created_at < now() - interval '1 day';
$$;

-- Reads the receipts that came back, then asks for the ones now due. A token registered again after the send (the app
-- was reinstalled) is kept. A failed request is asked again after receipt_delay; a receipt Expo doesn't have yet is
-- let go, since the phone's next push brings another.
create function private.check_push_receipts(p_now timestamptz default now())
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  config private.notification_config;
  access_token text;
  headers jsonb := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json');
begin
  select * into config from private.notification_config;

  with answered as (
    select pr.id, pr.ticket_ids, pr.tokens, pr.sent_at,
           case when r.status_code = 200 and pg_input_is_valid(r.content, 'jsonb')
                     and jsonb_typeof(r.content::jsonb -> 'data') = 'object'
                then r.content::jsonb -> 'data' end as receipts
      from private.push_receipts pr
      join net._http_response r on r.id = pr.request_id
  ), removed as (
    delete from public.push_tokens pt
     using answered a, unnest(a.ticket_ids, a.tokens) as t (ticket_id, token)
     where pt.token = t.token and pt.updated_at <= a.sent_at
       and a.receipts -> t.ticket_id ->> 'status' = 'error'
       and a.receipts -> t.ticket_id -> 'details' ->> 'error' = 'DeviceNotRegistered'
  ), retried as (
    update private.push_receipts pr set request_id = null, ask_after = p_now + config.receipt_delay
      from answered a where pr.id = a.id and a.receipts is null
  )
  delete from private.push_receipts pr
   using answered a where pr.id = a.id and a.receipts is not null;

  delete from private.push_receipts pr where pr.sent_at <= p_now - config.receipt_max_age;

  if not exists (select 1 from private.push_receipts pr where pr.request_id is null and pr.ask_after <= p_now) then
    return;
  end if;
  select ds.decrypted_secret into access_token
    from vault.decrypted_secrets ds where ds.name = 'expo_push_access_token' limit 1;
  if access_token is not null then
    headers := headers || jsonb_build_object('Authorization', 'Bearer ' || access_token);
  end if;
  update private.push_receipts pr
     set request_id = net.http_post(url := config.receipts_url,
                                    body := jsonb_build_object('ids', to_jsonb(pr.ticket_ids)),
                                    headers := headers, timeout_milliseconds := 10000)
   where pr.request_id is null and pr.ask_after <= p_now;
end;
$$;

revoke all on function private.check_push_receipts(timestamptz) from public, anon, authenticated;

-- As before (an idle pass writes nothing), plus the receipts.
create or replace function private.run_notifications()
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  owner uuid;
begin
  for owner in
    delete from private.progress_checks c
     where c.owner_id in (select c2.owner_id from private.progress_checks c2 order by c2.queued_at limit 200)
    returning c.owner_id
  loop
    perform private.check_progress(owner);
  end loop;
  if exists (select 1 from private.push_requests) then
    perform private.read_push_responses();
  end if;
  if exists (select 1 from private.push_receipts) then
    perform private.check_push_receipts();
  end if;
  if not exists (select 1 from public.notifications n where n.push_state = 'pending') then
    return 0;
  end if;
  return private.send_pushes();
end;
$$;
