-- Activities tab + inbox (step 20): the player searches their own activities (name / date range / type, keyset paging
-- kept), renames one, and sees an inbox of activities that earned nothing with the reason why, which they can dismiss
-- one by one or all at once. Uploads still waiting on the phone are listed by the app from its own queue (SQLite).
--
-- Clients still have no update grant on activities: renaming and dismissing go through validated functions only.

-- Why an activity earned nothing (no cell became, or stayed, the player's). Checked in this order:
--   capture_failed  capture kept erroring after every retry (status 'failed');
--   flagged         anti-cheat dropped fixes (activities.flags says which; each has a sentence in the app);
--   privacy_zones   every fix was inside the player's privacy zones, so no route is stored;
--   too_short       what was left covered no grid cell centre;
--   too_late        everything it covered was claimed more recently by someone else.
create type public.inbox_reason as enum ('capture_failed', 'flagged', 'privacy_zones', 'too_short', 'too_late');

alter table public.activities
  -- When the player dismissed the activity from their inbox (null = not dismissed). Owner-only like the rest of the row.
  add column inbox_dismissed_at timestamptz;

comment on column public.activities.inbox_dismissed_at is
  'When the owner dismissed this activity from the "needs attention" inbox; set only by dismiss_inbox.';

-- The reason an activity belongs in the inbox, or null when it earned something or capture hasn't finished.
-- Earned = new + taken + kept (refreshing your own cells counts), i.e. anything covered that wasn't too late.
create function private.inbox_reason(
  p_status public.activity_status,
  p_flags public.activity_flag[],
  p_route_missing boolean,
  p_covered_m2 double precision,
  p_too_late_m2 double precision
)
returns public.inbox_reason
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when p_status = 'failed' then 'capture_failed'::public.inbox_reason
    when p_status <> 'done' or p_covered_m2 is null then null
    when p_covered_m2 > coalesce(p_too_late_m2, 0) then null
    when cardinality(p_flags) > 0 then 'flagged'
    when p_route_missing then 'privacy_zones'
    when p_covered_m2 = 0 then 'too_short'
    else 'too_late'
  end
$$;

-- Search ------------------------------------------------------------------------------------------------------------

-- Step 19's body plus optional filters: name contains `search` (case-insensitive, trimmed, LIKE wildcards matched
-- literally, blank = any), `activity_type`, and started_at in [started_from, started_before). The keyset cursor is
-- unchanged; filtered pages still walk activities_owner_started_idx (one player's rows, thousands at most).
drop function public.my_activities(timestamptz, uuid, integer);
create function public.my_activities(
  before_started_at timestamptz default null,
  before_id uuid default null,
  page_size integer default 30,
  search text default null,
  activity_type public.activity_type default null,
  started_from timestamptz default null,
  started_before timestamptz default null
)
returns table (
  id uuid,
  type public.activity_type,
  status public.activity_status,
  started_at timestamptz,
  ended_at timestamptz,
  distance_m double precision,
  moving_s double precision,
  new_m2 double precision,
  taken_m2 double precision,
  flags public.activity_flag[],
  name text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.type, a.status, a.started_at, a.ended_at, a.distance_m, a.moving_s, r.new_m2, r.taken_m2, a.flags,
         a.name
    from public.activities a
    left join public.capture_results r on r.activity_id = a.id
   where a.owner_id = (select auth.uid())
     and (my_activities.before_started_at is null
          or (a.started_at, a.id) < (my_activities.before_started_at,
                                     coalesce(my_activities.before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
     and (nullif(btrim(my_activities.search), '') is null
          or a.name ilike '%' || replace(replace(replace(left(btrim(my_activities.search), 80),
                                                         '\', '\\'), '%', '\%'), '_', '\_') || '%')
     and (my_activities.activity_type is null or a.type = my_activities.activity_type)
     and (my_activities.started_from is null or a.started_at >= my_activities.started_from)
     and (my_activities.started_before is null or a.started_at < my_activities.started_before)
   order by a.started_at desc, a.id desc
   limit least(greatest(coalesce(my_activities.page_size, 30), 1), 100)
$$;

comment on function public.my_activities(timestamptz, uuid, integer, text, public.activity_type, timestamptz, timestamptz) is
  'The caller''s activities newest first (keyset pages of up to 100), optionally filtered by name, type and start '
  'time, with name, capture areas and anti-cheat flags.';

revoke all on function public.my_activities(timestamptz, uuid, integer, text, public.activity_type, timestamptz, timestamptz)
  from public, anon;
grant execute on function public.my_activities(timestamptz, uuid, integer, text, public.activity_type, timestamptz, timestamptz)
  to authenticated;

-- Rename ------------------------------------------------------------------------------------------------------------

-- Security definer because clients have no update grant on activities (the trail and capture columns must stay out
-- of their reach); it changes only the name, only on the caller's own row, with the upload's trimmed 1-80 rule.
create function private.rename_activity(p_activity_id uuid, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  clean_name text := nullif(btrim(p_name), '');
  stored text;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if clean_name is null or char_length(clean_name) > 80 then
    raise exception 'a name is 1 to 80 characters' using errcode = '22023';
  end if;
  update public.activities a set name = clean_name
   where a.id = p_activity_id and a.owner_id = caller
  returning a.name into stored;
  if not found then
    raise exception 'activity not found' using errcode = 'P0002';
  end if;
  return stored;
end;
$$;

revoke all on function private.rename_activity(uuid, text) from public, anon;
grant execute on function private.rename_activity(uuid, text) to authenticated;

create function public.rename_activity(activity_id uuid, new_name text)
returns text
language sql
security invoker
set search_path = ''
as $$
  select private.rename_activity(activity_id, new_name);
$$;

comment on function public.rename_activity(uuid, text) is
  'Renames one of the caller''s activities (trimmed, 1-80 characters) and returns the stored name.';

revoke all on function public.rename_activity(uuid, text) from public, anon, authenticated;
grant execute on function public.rename_activity(uuid, text) to authenticated;

-- Inbox -------------------------------------------------------------------------------------------------------------

create function public.my_inbox()
returns table (
  id uuid,
  type public.activity_type,
  started_at timestamptz,
  name text,
  reason public.inbox_reason,
  flags public.activity_flag[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id, i.type, i.started_at, i.name, i.reason, i.flags
    from (
      select a.id, a.type, a.started_at, a.name, a.flags,
             private.inbox_reason(a.status, a.flags, a.route is null, r.covered_m2, r.too_late_m2) as reason
        from public.activities a
        left join public.capture_results r on r.activity_id = a.id
       where a.owner_id = (select auth.uid())
         and a.inbox_dismissed_at is null
    ) i
   where i.reason is not null
   order by i.started_at desc, i.id desc
   limit 100
$$;

comment on function public.my_inbox() is
  'The caller''s activities that earned nothing and are not dismissed, newest first (up to 100), with the reason.';

revoke all on function public.my_inbox() from public, anon;
grant execute on function public.my_inbox() to authenticated;

-- Definer for the same reason as rename_activity: it sets only inbox_dismissed_at, only on the caller's rows.
-- p_activity_ids null = everything currently in the inbox (ids not in it are skipped); returns how many were dismissed.
create function private.dismiss_inbox(p_activity_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  n integer;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if cardinality(p_activity_ids) > 100 then
    raise exception 'too many activities' using errcode = '22023';
  end if;
  -- Only rows the inbox shows now: an activity still being captured must not be hidden before its outcome is known.
  update public.activities a set inbox_dismissed_at = now()
   where a.owner_id = caller
     and a.inbox_dismissed_at is null
     and (p_activity_ids is null or a.id = any (p_activity_ids))
     and private.inbox_reason(a.status, a.flags, a.route is null,
                              (select r.covered_m2 from public.capture_results r where r.activity_id = a.id),
                              (select r.too_late_m2 from public.capture_results r where r.activity_id = a.id))
         is not null;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function private.dismiss_inbox(uuid[]) from public, anon;
grant execute on function private.dismiss_inbox(uuid[]) to authenticated;

create function public.dismiss_inbox(activity_ids uuid[] default null)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.dismiss_inbox(activity_ids);
$$;

comment on function public.dismiss_inbox(uuid[]) is
  'Dismisses the given activities (null = all) from the caller''s inbox; returns how many were dismissed.';

revoke all on function public.dismiss_inbox(uuid[]) from public, anon, authenticated;
grant execute on function public.dismiss_inbox(uuid[]) to authenticated;

-- A re-run capture is a new outcome: if it earns nothing again, the activity comes back to the inbox.
create or replace function private.requeue_capture(p_activity_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.activities a where a.id = p_activity_id;
  if not found then
    raise exception 'activity % not found', p_activity_id using errcode = 'P0002';
  end if;
  if exists (select 1 from public.activities a where a.id = p_activity_id and a.trail is null and a.point_count > 0) then
    raise exception 'the raw trail of activity % is no longer stored', p_activity_id using errcode = '55000';
  end if;
  insert into private.capture_jobs (activity_id, ended_at)
  select a.id, a.ended_at from public.activities a where a.id = p_activity_id
  on conflict (activity_id) do update set attempts = 0, run_after = now(), lease_until = null, last_error_code = null;
  update public.activities a set status = 'pending', inbox_dismissed_at = null where a.id = p_activity_id;
end;
$$;
