-- Disk IO housekeeping: one capture worker, pg_cron history pruned nightly, idle notification passes write nothing.
begin;
select plan(8);

select is(
  (select count(*)::integer from cron.job where command like '%run_capture_worker%'),
  1,
  'a single cron job runs the capture worker'
);
select isnt_empty(
  $$ select 1 from cron.job where jobname = 'prune-cron-history' and command = 'select private.prune_cron_history()' $$,
  'cron run history is pruned by a nightly job'
);

-- Config table: private, RLS on, one row
select ok(
  (select relrowsecurity from pg_class where oid = 'private.cron_config'::regclass),
  'cron_config has RLS on'
);
select ok(
  not has_table_privilege('authenticated', 'private.cron_config', 'select')
    and not has_table_privilege('anon', 'private.cron_config', 'select'),
  'clients cannot read cron_config'
);
select throws_ok(
  $$ insert into private.cron_config (id) values (false) $$,
  '23514', null,
  'cron_config holds one row only'
);
select ok(
  not has_function_privilege('authenticated', 'private.prune_cron_history()', 'execute')
    and not has_function_privilege('anon', 'private.prune_cron_history()', 'execute'),
  'clients cannot prune cron history'
);

-- Prune keeps recent runs and deletes old ones
insert into cron.job_run_details (jobid, runid, database, username, command, status, start_time, end_time)
values (0, -1001, 'postgres', 'postgres', 'select 1', 'succeeded', now() - interval '5 days', now() - interval '5 days'),
       (0, -1002, 'postgres', 'postgres', 'select 1', 'succeeded', now() - interval '1 hour', now() - interval '1 hour');
select private.prune_cron_history();
select is(
  (select array_agg(runid order by runid) from cron.job_run_details where runid in (-1001, -1002)),
  array[-1002::bigint],
  'runs older than keep_history are deleted, recent ones kept'
);

-- An idle pass (nothing pending, no requests waiting) returns 0 and sends nothing
update public.notifications set push_state = 'off' where push_state = 'pending';
delete from private.push_requests;
select is(private.run_notifications(), 0, 'an idle notification pass queues no pushes');

select * from finish();
rollback;
