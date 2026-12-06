-- Disk IO on the Free plan's small instance. Idle, the database ran ~19,000 pg_cron runs a day and pg_cron writes
-- each run's status to cron.job_run_details about five times, each in its own commit, never deleting the rows
-- (76,000 after five days). The notification pass also rebuilt a temporary table every minute with nothing to send.
-- That emptied the project's Disk IO budget with eight players. This migration cuts the idle writes:
--   1. one capture worker instead of two (the second only helps when a huge activity holds the first: re-add it with
--      cron.schedule('capture-worker-2', ...) once real load needs it);
--   2. cron run history older than private.cron_config.keep_history is deleted every night;
--   3. the notification pass skips the push steps when nothing is pending or awaiting an answer.

-- 1. One capture worker -----------------------------------------------------------------------------------------------

select cron.unschedule('capture-worker-2');

-- 2. Prune pg_cron's run history --------------------------------------------------------------------------------------

create table private.cron_config (
  id boolean primary key default true check (id),
  keep_history interval not null default interval '2 days' check (keep_history >= interval '1 hour')
);
insert into private.cron_config default values;
alter table private.cron_config enable row level security;
revoke all on private.cron_config from public, anon, authenticated;

comment on table private.cron_config is 'pg_cron housekeeping: how long cron.job_run_details rows are kept.';

create function private.prune_cron_history()
returns integer
language sql
volatile
security invoker
set search_path = ''
as $$
  with gone as (
    delete from cron.job_run_details d
     where d.end_time < now() - (select c.keep_history from private.cron_config c)
    returning 1
  )
  select count(*)::integer from gone;
$$;

revoke all on function private.prune_cron_history() from public, anon, authenticated;

select cron.schedule('prune-cron-history', '7 4 * * *', 'select private.prune_cron_history()');

-- 3. Idle notification passes write nothing ---------------------------------------------------------------------------

-- send_pushes only touches pending notifications and read_push_responses only push_requests rows, so skipping them when
-- there are none changes no result; it saves the temporary table send_pushes builds (catalog writes every minute).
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
  if not exists (select 1 from public.notifications n where n.push_state = 'pending') then
    return 0;
  end if;
  return private.send_pushes();
end;
$$;

revoke all on function private.run_notifications() from public, anon, authenticated;
