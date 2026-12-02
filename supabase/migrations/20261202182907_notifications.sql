-- Notifications (step 28): an in-app list (the bell on the map) and, for players who turned a type on, push
-- notifications through Expo's push service (FCM on Android, APNs on iOS).
--
-- Kinds: territory_taken (another player's newer claim took some of your cells), capture_ready (your activity's capture
-- finished), badge_earned and level_up (checked after each capture and each finished season / city week). Every kind
-- lands in public.notifications; a push goes out only when the owner turned that type on (all start off, consent is
-- explicit) and has a registered device. Pushes carry no location: names, areas, a badge id or a level, and the
-- player's own activity id for capture_ready.
--
-- Owner's calls: territory_taken pushes are batched (each covers everything taken since the last one), at most 5 a
-- day, at least 1 hour apart; quiet hours 22:00–08:00 Pakistan time hold every push except capture_ready (a direct
-- answer to what the player just did). Sending runs in Postgres: pg_cron calls private.run_notifications() every
-- minute, which posts due pushes to Expo with pg_net; the Expo access token is a Vault secret
-- (`expo_push_access_token`), never in the app or in this file. Push texts are English (Urdu is paused, step 26b-1).

create extension if not exists pg_net with schema extensions;

-- Tuning --------------------------------------------------------------------------------------------------------------

create table private.notification_config (
  id boolean primary key default true check (id),
  taken_max_per_day integer not null check (taken_max_per_day > 0),
  taken_min_gap interval not null check (taken_min_gap >= interval '0'),
  quiet_start time not null,
  quiet_end time not null,
  -- The calendar quiet hours and "a day" follow.
  time_zone text not null,
  -- A push not sent by then (quiet hours, the daily cap) is dropped; the in-app list still has it.
  push_max_age interval not null check (push_max_age > interval '0'),
  -- In-app notifications older than this are deleted.
  keep_for interval not null check (keep_for > interval '0'),
  -- Devices one player may register (oldest dropped first).
  max_devices integer not null check (max_devices > 0),
  push_url text not null
);

comment on table private.notification_config is 'Notification tuning (step 28): batching, quiet hours, retention.';

insert into private.notification_config
  (taken_max_per_day, taken_min_gap, quiet_start, quiet_end, time_zone, push_max_age, keep_for, max_devices, push_url)
values (5, interval '1 hour', '22:00', '08:00', 'Asia/Karachi', interval '24 hours', interval '90 days', 5,
        'https://exp.host/--/api/v2/push/send');

alter table private.notification_config enable row level security;
revoke all on table private.notification_config from public, anon, authenticated;

-- Settings ------------------------------------------------------------------------------------------------------------

-- Which push types the player turned on. No row = everything off. Written only through set_notification_settings.
create table public.notification_settings (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  territory_taken boolean not null default false,
  capture_ready boolean not null default false,
  -- New badges and levels.
  progress boolean not null default false,
  updated_at timestamptz not null default now()
);

comment on table public.notification_settings is 'Push types the player turned on (all off until they choose).';

alter table public.notification_settings enable row level security;
revoke all on table public.notification_settings from public, anon, authenticated;
-- Owner-only by RLS; nothing in it is another player's.
grant select on table public.notification_settings to authenticated;

create policy "notification_settings: owner can read"
  on public.notification_settings for select
  to authenticated
  using (owner_id = (select auth.uid()));

-- Devices -------------------------------------------------------------------------------------------------------------

-- Expo push tokens, one per installed build. A token belongs to whoever signed in on that phone last.
create table public.push_tokens (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$'),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);

comment on table public.push_tokens is 'Expo push tokens per device. Written only by register/unregister_push_token.';

create index push_tokens_owner_id_idx on public.push_tokens (owner_id);

alter table public.push_tokens enable row level security;
revoke all on table public.push_tokens from public, anon, authenticated;

-- Notifications -------------------------------------------------------------------------------------------------------

create type public.notification_kind as enum ('territory_taken', 'capture_ready', 'badge_earned', 'level_up');

create table public.notifications (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  -- territory_taken: the activity that took the cells (another player's: never sent to the client);
  -- capture_ready: the player's own activity. Deleting the activity deletes the notification.
  activity_id uuid references public.activities (id) on delete cascade,
  area_m2 double precision check (area_m2 >= 0),
  badge_id text references private.badges (id),
  level integer check (level > 0),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  -- pending → sent (pushed), off (type off or no device when due) or expired (held past push_max_age).
  push_state text not null default 'pending' check (push_state in ('pending', 'sent', 'off', 'expired')),
  check ((kind in ('territory_taken', 'capture_ready')) = (activity_id is not null)),
  check ((kind = 'badge_earned') = (badge_id is not null)),
  check ((kind = 'level_up') = (level is not null))
);

comment on table public.notifications is
  'In-app notifications (the bell) and their push state. Read via my_notifications; written by the server only.';

create unique index notifications_activity_once_idx
  on public.notifications (owner_id, kind, activity_id) where activity_id is not null;
create index notifications_owner_id_idx on public.notifications (owner_id, id desc);
create index notifications_pending_idx on public.notifications (owner_id) where push_state = 'pending';
create index notifications_activity_id_idx on public.notifications (activity_id) where activity_id is not null;
create index notifications_created_at_idx on public.notifications (created_at);

alter table public.notifications enable row level security;
revoke all on table public.notifications from public, anon, authenticated;

-- Defence in depth: no grants today (reads go through my_notifications), but a future grant stays owner-only.
create policy "notifications: owner can read"
  on public.notifications for select
  to authenticated
  using (owner_id = (select auth.uid()));

-- Pushes sent, for the territory_taken cap and gap. Kept two days.
create table private.push_log (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  sent_at timestamptz not null default now()
);

create index push_log_owner_kind_idx on private.push_log (owner_id, kind, sent_at desc);

alter table private.push_log enable row level security;
revoke all on table private.push_log from public, anon, authenticated;

-- pg_net requests in flight and the token behind each message, so Expo's "DeviceNotRegistered" tickets remove the
-- token. Deleted once read (or after a day).
create table private.push_requests (
  request_id bigint primary key,
  tokens text[] not null,
  created_at timestamptz not null default now()
);

alter table private.push_requests enable row level security;
revoke all on table private.push_requests from public, anon, authenticated;

-- Progress (badges + levels) ------------------------------------------------------------------------------------------

-- The level and badge counts already announced, so a check only reports what's new.
create table private.progress_seen (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  level integer not null,
  -- badge id → times earned (most badges are earned once; podiums and wins count up).
  badges jsonb not null default '{}'
);

alter table private.progress_seen enable row level security;
revoke all on table private.progress_seen from public, anon, authenticated;

-- Players whose progress may have changed (a capture, a finished season or city week). Drained every minute.
create table private.progress_checks (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  queued_at timestamptz not null default now()
);

alter table private.progress_checks enable row level security;
revoke all on table private.progress_checks from public, anon, authenticated;

-- The player's level and earned badge counts right now. my_progress / my_badges act on auth.uid(), so the claims are
-- set for the call and restored after it (this runs in cron and triggers, never for a client).
create function private.progress_now(p_owner uuid)
returns table (level integer, badges jsonb)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  saved text := current_setting('request.jwt.claims', true);
  saved_sub text := current_setting('request.jwt.claim.sub', true);
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_owner, 'role', 'authenticated')::text, true);
  select p.level into level from private.my_progress() p;
  select coalesce(jsonb_object_agg(b.badge_id, b.times) filter (where b.times > 0), '{}')
    into badges from private.my_badges() b;
  perform set_config('request.jwt.claims', coalesce(saved, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(saved_sub, ''), true);
  return next;
end;
$$;

revoke all on function private.progress_now(uuid) from public, anon, authenticated;

-- Adds level_up / badge_earned notifications for what changed since the last check, then remembers the new state.
-- A player never checked before starts from level 1 (0 XP) and no badges.
create function private.check_progress(p_owner uuid)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  now_ record;
  seen record;
  start_level integer;
begin
  if not exists (select 1 from public.profiles p where p.id = p_owner) then
    return;
  end if;
  select * into now_ from private.progress_now(p_owner);
  select * into seen from private.progress_seen s where s.owner_id = p_owner;
  select lv.level into start_level
    from private.progress_config c, lateral private.level_for_xp(0, c.level_base_xp, c.level_growth) lv;

  if now_.level > coalesce(seen.level, start_level) then
    insert into public.notifications (owner_id, kind, level) values (p_owner, 'level_up', now_.level);
  end if;

  insert into public.notifications (owner_id, kind, badge_id)
  select p_owner, 'badge_earned', b.key
    from jsonb_each_text(now_.badges) b
   where b.value::integer > coalesce((seen.badges ->> b.key)::integer, 0)
   order by (select bd.sort from private.badges bd where bd.id = b.key);

  insert into private.progress_seen (owner_id, level, badges)
  values (p_owner, greatest(now_.level, coalesce(seen.level, start_level)), now_.badges)
  on conflict (owner_id) do update set level = excluded.level, badges = excluded.badges;
end;
$$;

revoke all on function private.check_progress(uuid) from public, anon, authenticated;

-- Existing players start from what they have now, so the first check doesn't announce old badges.
insert into private.progress_seen (owner_id, level, badges)
select p.id, s.level, s.badges from public.profiles p, lateral private.progress_now(p.id) s
 where s.level is not null;

-- Producers -----------------------------------------------------------------------------------------------------------

-- A finished capture: capture_ready for the owner, territory_taken for each player who lost cells to it, and a
-- progress check. Re-runs of the same activity add nothing (one row per owner, kind and activity).
create function private.notify_capture()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.notifications (owner_id, kind, activity_id, area_m2)
  values (new.owner_id, 'capture_ready', new.activity_id, new.new_m2 + new.taken_m2)
  on conflict (owner_id, kind, activity_id) where activity_id is not null do nothing;

  insert into public.notifications (owner_id, kind, activity_id, area_m2)
  select ac.from_owner_id, 'territory_taken', new.activity_id, count(*) * private.grid_cell_size_m() ^ 2
    from private.activity_captures ac
   where ac.activity_id = new.activity_id and ac.outcome = 'taken'
     and ac.from_owner_id is not null and ac.from_owner_id <> new.owner_id
   group by ac.from_owner_id
  on conflict (owner_id, kind, activity_id) where activity_id is not null do nothing;

  insert into private.progress_checks (owner_id) values (new.owner_id) on conflict do nothing;
  return null;
end;
$$;

revoke all on function private.notify_capture() from public, anon, authenticated;

create trigger capture_results_notify
  after insert or update of status on public.capture_results
  for each row when (new.status = 'done')
  execute function private.notify_capture();

-- Season and city-week placings can earn badges.
create function private.queue_progress_check()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into private.progress_checks (owner_id) values (new.owner_id) on conflict do nothing;
  return null;
end;
$$;

revoke all on function private.queue_progress_check() from public, anon, authenticated;

create trigger season_results_progress_check
  after insert on private.season_results
  for each row execute function private.queue_progress_check();
create trigger competition_results_progress_check
  after insert on private.competition_results
  for each row execute function private.queue_progress_check();

-- Push texts ----------------------------------------------------------------------------------------------------------

-- Same steps as the app's formatArea: m² under a hectare, ha under a km², then km² (floored, never overstated).
create function private.format_area(p_m2 double precision)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when p_m2 < 10000 then to_char(floor(greatest(p_m2, 0)), 'FM999,999,990') || ' m²'
    when p_m2 < 1000000 then to_char(floor(p_m2 / 100) / 100, 'FM999,990.00') || ' ha'
    else to_char(floor(p_m2 / 10000) / 100, 'FM999,999,990.00') || ' km²'
  end
$$;

revoke all on function private.format_area(double precision) from public, anon, authenticated;

create function private.quiet_now(p_now timestamptz)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select case when c.quiet_start <= c.quiet_end
              then (p_now at time zone c.time_zone)::time >= c.quiet_start
                   and (p_now at time zone c.time_zone)::time < c.quiet_end
              else (p_now at time zone c.time_zone)::time >= c.quiet_start
                   or (p_now at time zone c.time_zone)::time < c.quiet_end end
    from private.notification_config c
$$;

revoke all on function private.quiet_now(timestamptz) from public, anon, authenticated;

create function private.push_type_on(s public.notification_settings, p_kind public.notification_kind)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select coalesce(case p_kind when 'territory_taken' then s.territory_taken
                              when 'capture_ready' then s.capture_ready
                              else s.progress end, false)
$$;

revoke all on function private.push_type_on(public.notification_settings, public.notification_kind)
  from public, anon, authenticated;

-- The pushes due at p_now, one per row: territory_taken batched per player (cap, gap, quiet hours), the rest one per
-- notification (quiet hours except capture_ready). Only players who turned the type on and have a device. No writes,
-- so tests can call it with any time.
create function private.due_pushes(p_now timestamptz default now())
returns table (
  owner_id uuid, kind public.notification_kind, notification_ids bigint[], title text, body text, data jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  with config as (
    select c.* from private.notification_config c
  ), pending as (
    select n.*
      from public.notifications n
      join public.notification_settings s on s.owner_id = n.owner_id
     where n.push_state = 'pending'
       and n.created_at > p_now - (select push_max_age from config)
       and private.push_type_on(s, n.kind)
       and exists (select 1 from public.push_tokens t where t.owner_id = n.owner_id)
  ), taken_ok as (
    select p.owner_id
      from pending p
     where p.kind = 'territory_taken' and not private.quiet_now(p_now)
     group by p.owner_id
    having (select count(*) from private.push_log l
             where l.owner_id = p.owner_id and l.kind = 'territory_taken'
               and (l.sent_at at time zone (select time_zone from config))::date
                   = (p_now at time zone (select time_zone from config))::date)
             < (select taken_max_per_day from config)
       and coalesce((select max(l.sent_at) from private.push_log l
                      where l.owner_id = p.owner_id and l.kind = 'territory_taken'), '-infinity')
             <= p_now - (select taken_min_gap from config)
  ), taken_by as (
    select p.owner_id, a.owner_id as actor_id, sum(p.area_m2) as area_m2, max(p.id) as last_id
      from pending p
      join taken_ok k on k.owner_id = p.owner_id
      join public.activities a on a.id = p.activity_id
     where p.kind = 'territory_taken'
     group by p.owner_id, a.owner_id
  ), taken as (
    select tb.owner_id,
           (select array_agg(p.id order by p.id) from pending p
             where p.owner_id = tb.owner_id and p.kind = 'territory_taken') as ids,
           sum(tb.area_m2) as area_m2,
           count(*) as actors,
           (array_agg(tb.actor_id order by tb.area_m2 desc, tb.last_id desc))[1] as top_actor
      from taken_by tb
     group by tb.owner_id
  )
  select t.owner_id, 'territory_taken'::public.notification_kind, t.ids,
         'Your land was taken',
         case when t.actors = 1 then format('%s took %s of your land.', coalesce(pr.display_name, 'A player'),
                                            private.format_area(t.area_m2))
              when t.actors = 2 then format('%s and 1 other player took %s of your land.',
                                            coalesce(pr.display_name, 'A player'), private.format_area(t.area_m2))
              else format('%s and %s other players took %s of your land.', coalesce(pr.display_name, 'A player'),
                          t.actors - 1, private.format_area(t.area_m2)) end,
         jsonb_build_object('kind', 'territory_taken')
    from taken t
    left join public.profiles pr on pr.id = t.top_actor
  union all
  select p.owner_id, p.kind, array[p.id],
         case p.kind when 'capture_ready' then 'Capture ready'
                     when 'badge_earned' then 'New badge'
                     else format('Level %s', p.level) end,
         case p.kind when 'capture_ready' then
                       case when p.area_m2 > 0 then format('You claimed %s. Tap to see it.', private.format_area(p.area_m2))
                            else 'Your activity is processed. Tap to see what it earned.' end
                     when 'badge_earned' then 'You earned a badge. Tap to see it.'
                     else format('You reached level %s.', p.level) end,
         case when p.kind = 'capture_ready'
              then jsonb_build_object('kind', p.kind, 'activityId', p.activity_id)
              else jsonb_build_object('kind', p.kind) end
    from pending p
   where p.kind <> 'territory_taken'
     and (p.kind = 'capture_ready' or not private.quiet_now(p_now))
$$;

revoke all on function private.due_pushes(timestamptz) from public, anon, authenticated;

-- Sending -------------------------------------------------------------------------------------------------------------

-- Android notification channel per kind (the app creates them; players can mute each in system settings too).
create function private.push_channel(p_kind public.notification_kind)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select case p_kind when 'territory_taken' then 'territory' when 'capture_ready' then 'activity' else 'progress' end
$$;

revoke all on function private.push_channel(public.notification_kind) from public, anon, authenticated;

-- Marks what can't be pushed, posts what's due to Expo (100 messages a request) and logs it. Returns messages queued.
create function private.send_pushes(p_now timestamptz default now())
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  config private.notification_config;
  access_token text;
  headers jsonb := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json');
  batch record;
  request_id bigint;
  queued integer := 0;
begin
  select * into config from private.notification_config;

  update public.notifications n set push_state = 'expired'
   where n.push_state = 'pending' and n.created_at <= p_now - config.push_max_age;
  update public.notifications n set push_state = 'off'
   where n.push_state = 'pending'
     and (not coalesce((select private.push_type_on(s, n.kind) from public.notification_settings s
                         where s.owner_id = n.owner_id), false)
          or not exists (select 1 from public.push_tokens t where t.owner_id = n.owner_id));

  drop table if exists pg_temp.due;
  create temporary table due on commit drop as select * from private.due_pushes(p_now);
  if not exists (select 1 from due) then
    return 0;
  end if;

  select ds.decrypted_secret into access_token
    from vault.decrypted_secrets ds where ds.name = 'expo_push_access_token' limit 1;
  if access_token is not null then
    headers := headers || jsonb_build_object('Authorization', 'Bearer ' || access_token);
  end if;

  for batch in
    select array_agg(m.message order by m.n) as messages, array_agg(m.token order by m.n) as tokens
      from (
        select t.token,
               jsonb_build_object('to', t.token, 'title', d.title, 'body', d.body, 'data', d.data,
                                  'sound', 'default', 'priority', 'high', 'channelId', private.push_channel(d.kind))
                 as message,
               row_number() over (order by d.owner_id, d.kind, t.token) as n
          from due d
          join public.push_tokens t on t.owner_id = d.owner_id
      ) m
     group by (m.n - 1) / 100
  loop
    request_id := net.http_post(url := config.push_url, body := to_jsonb(batch.messages), headers := headers,
                                timeout_milliseconds := 10000);
    insert into private.push_requests (request_id, tokens) values (request_id, batch.tokens);
    queued := queued + cardinality(batch.messages);
  end loop;

  insert into private.push_log (owner_id, kind, sent_at) select d.owner_id, d.kind, p_now from due d;
  update public.notifications n set push_state = 'sent'
   where n.id in (select unnest(d.notification_ids) from due d);
  drop table due;
  return queued;
end;
$$;

revoke all on function private.send_pushes(timestamptz) from public, anon, authenticated;

-- Reads Expo's answers: a "DeviceNotRegistered" ticket means the app was uninstalled, so its token goes.
create function private.read_push_responses()
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  with answered as (
    select pr.request_id, pr.tokens, r.content
      from private.push_requests pr
      join net._http_response r on r.id = pr.request_id
  ), gone as (
    select a.tokens[t.ord::integer] as token
      from answered a,
           lateral jsonb_array_elements(
             case when pg_input_is_valid(a.content, 'jsonb')
                       and jsonb_typeof(a.content::jsonb -> 'data') = 'array'
                  then a.content::jsonb -> 'data' else '[]'::jsonb end
           ) with ordinality as t (ticket, ord)
     where t.ticket ->> 'status' = 'error' and t.ticket -> 'details' ->> 'error' = 'DeviceNotRegistered'
  ), removed as (
    delete from public.push_tokens pt where pt.token in (select g.token from gone g)
  )
  delete from private.push_requests pr
   where pr.request_id in (select a.request_id from answered a) or pr.created_at < now() - interval '1 day';
$$;

revoke all on function private.read_push_responses() from public, anon, authenticated;

-- Every minute (pg_cron): progress checks, then pushes, then Expo's earlier answers.
create function private.run_notifications()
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
  perform private.read_push_responses();
  return private.send_pushes();
end;
$$;

revoke all on function private.run_notifications() from public, anon, authenticated;

create function private.expire_notifications()
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  delete from public.notifications n
   where n.created_at < now() - (select c.keep_for from private.notification_config c);
  delete from private.push_log l where l.sent_at < now() - interval '2 days';
$$;

revoke all on function private.expire_notifications() from public, anon, authenticated;

select cron.schedule('notifications', '* * * * *', 'select private.run_notifications()');
select cron.schedule('expire-notifications', '41 3 * * *', 'select private.expire_notifications()');

-- Client RPCs ---------------------------------------------------------------------------------------------------------

-- Security definer, stated reason: writes a table clients have no grants on. Acts on auth.uid() only.
create function private.set_notification_settings(
  p_territory_taken boolean, p_capture_ready boolean, p_progress boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_territory_taken is null or p_capture_ready is null or p_progress is null then
    raise exception 'every type needs a value' using errcode = '22023';
  end if;
  insert into public.notification_settings (owner_id, territory_taken, capture_ready, progress)
  values ((select auth.uid()), p_territory_taken, p_capture_ready, p_progress)
  on conflict (owner_id) do update
    set territory_taken = excluded.territory_taken, capture_ready = excluded.capture_ready,
        progress = excluded.progress, updated_at = now();
end;
$$;

revoke all on function private.set_notification_settings(boolean, boolean, boolean) from public, anon;
grant execute on function private.set_notification_settings(boolean, boolean, boolean) to authenticated;

create function public.set_notification_settings(
  territory_taken boolean, capture_ready boolean, progress boolean
)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.set_notification_settings(territory_taken, capture_ready, progress);
$$;

comment on function public.set_notification_settings(boolean, boolean, boolean) is
  'Turns each push type on or off for the caller.';

revoke all on function public.set_notification_settings(boolean, boolean, boolean) from public, anon;
grant execute on function public.set_notification_settings(boolean, boolean, boolean) to authenticated;

-- Security definer, stated reason: a token last used by another account on the same phone moves to the caller, a row
-- RLS would hide. Acts on auth.uid() only; keeps the newest max_devices tokens per player.
create function private.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$' then
    raise exception 'invalid push token' using errcode = '22023';
  end if;
  if p_platform is null or p_platform not in ('android', 'ios') then
    raise exception 'invalid platform' using errcode = '22023';
  end if;
  -- clock_timestamp, not now(): devices registered in one transaction still keep their order.
  insert into public.push_tokens (token, owner_id, platform, updated_at)
  values (p_token, (select auth.uid()), p_platform, clock_timestamp())
  on conflict (token) do update
    set owner_id = excluded.owner_id, platform = excluded.platform, updated_at = excluded.updated_at;
  delete from public.push_tokens t
   where t.owner_id = (select auth.uid())
     and t.token not in (select t2.token from public.push_tokens t2 where t2.owner_id = (select auth.uid())
                          order by t2.updated_at desc
                          limit (select c.max_devices from private.notification_config c));
end;
$$;

revoke all on function private.register_push_token(text, text) from public, anon;
grant execute on function private.register_push_token(text, text) to authenticated;

create function public.register_push_token(token text, platform text)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.register_push_token(token, platform);
$$;

comment on function public.register_push_token(text, text) is 'Registers this device''s Expo push token for the caller.';

revoke all on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;

-- Definer for the same reason as register; removes the token only if it's the caller's (sign out).
create function private.unregister_push_token(p_token text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.push_tokens t where t.token = p_token and t.owner_id = (select auth.uid());
$$;

revoke all on function private.unregister_push_token(text) from public, anon;
grant execute on function private.unregister_push_token(text) to authenticated;

create function public.unregister_push_token(token text)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.unregister_push_token(token);
$$;

comment on function public.unregister_push_token(text) is 'Stops pushes to this device (sign out).';

revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.unregister_push_token(text) to authenticated;

-- Security definer, stated reason: territory_taken shows the taker's display name, which RLS hides. Acts on auth.uid()
-- rows only; returns a name and an area for others' activities, never their id, cells, places or times.
create function private.my_notifications(p_before bigint, p_limit integer)
returns table (
  id bigint, kind public.notification_kind, created_at timestamptz, read boolean, area_m2 double precision,
  actor_name text, activity_id uuid, badge_id text, level integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.kind, n.created_at, n.read_at is not null, n.area_m2,
         case when n.kind = 'territory_taken' then pr.display_name end,
         case when n.kind = 'capture_ready' then n.activity_id end,
         n.badge_id, n.level
    from public.notifications n
    left join public.activities a on a.id = n.activity_id and n.kind = 'territory_taken'
    left join public.profiles pr on pr.id = a.owner_id
   where n.owner_id = (select auth.uid())
     and (p_before is null or n.id < p_before)
   order by n.id desc
   limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;

revoke all on function private.my_notifications(bigint, integer) from public, anon;
grant execute on function private.my_notifications(bigint, integer) to authenticated;

create function public.my_notifications(before_id bigint default null, max_rows integer default 30)
returns table (
  id bigint, kind public.notification_kind, created_at timestamptz, read boolean, area_m2 double precision,
  actor_name text, activity_id uuid, badge_id text, level integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.my_notifications(before_id, max_rows);
$$;

comment on function public.my_notifications(bigint, integer) is
  'The caller''s notifications, newest first, keyset-paged by id (≤100 a page).';

revoke all on function public.my_notifications(bigint, integer) from public, anon;
grant execute on function public.my_notifications(bigint, integer) to authenticated;

-- Definer: no table grants for clients. Counts the caller's unread rows only.
create function private.unread_notifications()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.notifications n
   where n.owner_id = (select auth.uid()) and n.read_at is null;
$$;

revoke all on function private.unread_notifications() from public, anon;
grant execute on function private.unread_notifications() to authenticated;

create function public.unread_notifications()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select private.unread_notifications();
$$;

comment on function public.unread_notifications() is 'How many of the caller''s notifications are unread (the bell).';

revoke all on function public.unread_notifications() from public, anon;
grant execute on function public.unread_notifications() to authenticated;

-- Definer: marks the caller's rows only, ids from the list on screen (≤100). Returns how many changed.
create function private.mark_notifications_read(p_ids bigint[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) > 100 then
    raise exception 'between 0 and 100 ids' using errcode = '22023';
  end if;
  update public.notifications n set read_at = now()
   where n.owner_id = (select auth.uid()) and n.id = any (p_ids) and n.read_at is null;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function private.mark_notifications_read(bigint[]) from public, anon;
grant execute on function private.mark_notifications_read(bigint[]) to authenticated;

create function public.mark_notifications_read(ids bigint[])
returns integer
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.mark_notifications_read(ids);
$$;

comment on function public.mark_notifications_read(bigint[]) is 'Marks the given notifications (the caller''s) read.';

revoke all on function public.mark_notifications_read(bigint[]) from public, anon;
grant execute on function public.mark_notifications_read(bigint[]) to authenticated;

-- Export --------------------------------------------------------------------------------------------------------------

-- Definer: clients have no grants on notifications; the caller's own rows only, for export_my_data.
create function private.my_notification_rows()
returns setof public.notifications
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.notifications n where n.owner_id = (select auth.uid());
$$;

revoke all on function private.my_notification_rows() from public, anon;
grant execute on function private.my_notification_rows() to authenticated;

-- Step 26's body plus notification settings and the in-app list (kinds, times, areas; no other player's name or id).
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
               'source', a.source, 'source_app', a.source_app,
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
    'notification_settings', (
      select json_build_object('territory_taken', s.territory_taken, 'capture_ready', s.capture_ready,
                               'progress', s.progress, 'updated_at', s.updated_at)
        from public.notification_settings s where s.owner_id = (select auth.uid())),
    'notifications', coalesce((
      select json_agg(json_build_object(
               'kind', n.kind, 'created_at', n.created_at, 'read_at', n.read_at, 'area_m2', n.area_m2,
               'activity_id', case when n.kind = 'capture_ready' then n.activity_id end,
               'badge_id', n.badge_id, 'level', n.level, 'push_state', n.push_state
             ) order by n.id)
        from private.my_notification_rows() n), '[]'::json),
    'contests', private.export_contests(),
    'cells', coalesce((
      select json_agg(json_build_array(c.cx, c.cy, c.captured_at) order by c.cx, c.cy)
        from public.cells c where c.owner_id = (select auth.uid())), '[]'::json),
    'cell_size_m', private.grid_cell_size_m(),
    'grid_srid', private.grid_srid()
  );
$$;
