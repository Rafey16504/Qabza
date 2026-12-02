-- Activities tab + inbox (step 20): search filters on my_activities, rename_activity, my_inbox reasons and
-- dismiss_inbox (one, all, never someone else's), all owner-only.
begin;
select plan(29);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  has_function_privilege('authenticated', 'public.rename_activity(uuid, text)', 'execute')
    and has_function_privilege('authenticated', 'public.my_inbox()', 'execute')
    and has_function_privilege('authenticated', 'public.dismiss_inbox(uuid[])', 'execute'),
  'signed-in players can rename, read and dismiss their inbox'
);
select ok(
  not has_function_privilege('anon', 'public.rename_activity(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'public.my_inbox()', 'execute')
    and not has_function_privilege('anon', 'public.dismiss_inbox(uuid[])', 'execute')
    and not has_function_privilege('anon',
      'public.my_activities(timestamptz, uuid, integer, text, public.activity_type, timestamptz, timestamptz)',
      'execute'),
  'anon can call none of them'
);
select ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('my_activities', 'rename_activity', 'my_inbox', 'dismiss_inbox')
       and p.prosecdef
  ),
  'the public RPCs are security invoker'
);
select ok(
  not has_column_privilege('authenticated', 'public.activities', 'name', 'update')
    and not has_column_privilege('authenticated', 'public.activities', 'inbox_dismissed_at', 'update'),
  'clients still cannot update activities directly'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
       ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

-- A 30 s walk/run east from Islamabad starting p_day days after 2026-11-01, with optional name and flags.
create function pg_temp.act(p_owner uuid, p_id uuid, p_day integer, p_type public.activity_type, p_name text,
                            p_flags public.activity_flag[] default '{}')
returns uuid
language plpgsql
as $$
declare
  start timestamptz := '2026-11-01 08:00+00'::timestamptz + make_interval(days => p_day);
  t0 double precision := extract(epoch from start) * 1000;
  trail extensions.geometry := extensions.st_setsrid(extensions.st_makeline(array(
    select extensions.st_makepointm(73.05 + s * 1e-5, 33.70, t0 + s * 1000) from generate_series(0, 30) s)), 4326);
begin
  insert into public.activities
    (id, owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m, name, flags)
  values (p_id, p_owner, gen_random_uuid(), p_type, start, start + interval '30 seconds',
          extensions.st_multi(trail)::extensions.geography, array_fill(5::real, array[31]), 31,
          extensions.st_length(trail::extensions.geography), p_name, p_flags);
  return p_id;
end;
$$;

create function pg_temp.result(p_id uuid, p_status public.activity_status, p_covered double precision,
                               p_new double precision, p_too_late double precision)
returns void
language sql
as $$
  insert into public.capture_results (activity_id, owner_id, status, covered_m2, new_m2, taken_m2, too_late_m2)
  select a.id, a.owner_id, p_status, p_covered, p_new, 0, p_too_late from public.activities a where a.id = p_id;
  update public.activities a set status = p_status where a.id = p_id;
$$;

-- Alice: day 0 earned, 1 kept own cells only, 2 flagged, 3 too short, 4 too late, 5 capture failed, 6 pending,
-- 7 all inside privacy zones (no route stored). Bob: day 8 too short.
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000000', 0, 'run', 'Morning run');
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'walk', 'Evening walk');
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000002', 2, 'cycle', '100% effort',
                   '{vehicle_speed}');
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000003', 3, 'run', 'Canal_loop');
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000004', 4, 'run', 'Canal run');
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000005', 5, 'walk', null);
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000006', 6, 'walk', null);
select pg_temp.act('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000007', 7, 'walk', null);
select pg_temp.act('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-0000-4000-8000-000000000008', 8, 'run', 'Morning run');
update public.activities set trail = null, accuracies_m = null, route = null, point_count = 0
 where id = 'aaaaaaaa-0000-4000-8000-000000000007';
select pg_temp.result('aaaaaaaa-0000-4000-8000-000000000000', 'done', 900, 500, 100);
select pg_temp.result('aaaaaaaa-0000-4000-8000-000000000001', 'done', 300, 0, 0);
select pg_temp.result('aaaaaaaa-0000-4000-8000-000000000002', 'done', 0, 0, 0);
select pg_temp.result('aaaaaaaa-0000-4000-8000-000000000003', 'done', 0, 0, 0);
select pg_temp.result('aaaaaaaa-0000-4000-8000-000000000004', 'done', 200, 0, 200);
select pg_temp.result('aaaaaaaa-0000-4000-8000-000000000005', 'failed', 0, 0, 0);
select pg_temp.result('aaaaaaaa-0000-4000-8000-000000000007', 'done', 0, 0, 0);
select pg_temp.result('bbbbbbbb-0000-4000-8000-000000000008', 'done', 0, 0, 0);

-- As Alice -----------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

-- Search
select results_eq(
  $$ select id from public.my_activities(search => '  canal ') $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000004'::uuid), ('aaaaaaaa-0000-4000-8000-000000000003'::uuid) $$,
  'search matches part of the name, trimmed and case-insensitive'
);
select results_eq(
  $$ select id from public.my_activities(search => '%') $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000002'::uuid) $$,
  '% is matched literally'
);
select results_eq(
  $$ select id from public.my_activities(search => 'l_r') $$,
  $$ select null::uuid where false $$,
  '_ is matched literally'
);
select is(
  (select count(*)::integer from public.my_activities(search => '   ')),
  8,
  'a blank search filters nothing'
);
select results_eq(
  $$ select id from public.my_activities(activity_type => 'run') $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000004'::uuid), ('aaaaaaaa-0000-4000-8000-000000000003'::uuid),
            ('aaaaaaaa-0000-4000-8000-000000000000'::uuid) $$,
  'type filter (never another player''s run)'
);
select results_eq(
  $$ select id from public.my_activities(started_from => '2026-11-03 00:00+00', started_before => '2026-11-05 00:00+00') $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000003'::uuid), ('aaaaaaaa-0000-4000-8000-000000000002'::uuid) $$,
  'date range: from inclusive, before exclusive'
);
select results_eq(
  $$ select id from public.my_activities('2026-11-05 08:00+00', 'aaaaaaaa-0000-4000-8000-000000000004', 1,
                                         activity_type => 'run') $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000003'::uuid) $$,
  'keyset paging still works with a filter'
);

-- Inbox
select results_eq(
  $$ select id, reason from public.my_inbox() $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000007'::uuid, 'privacy_zones'::public.inbox_reason),
            ('aaaaaaaa-0000-4000-8000-000000000005'::uuid, 'capture_failed'::public.inbox_reason),
            ('aaaaaaaa-0000-4000-8000-000000000004'::uuid, 'too_late'::public.inbox_reason),
            ('aaaaaaaa-0000-4000-8000-000000000003'::uuid, 'too_short'::public.inbox_reason),
            ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'flagged'::public.inbox_reason) $$,
  'the inbox lists what earned nothing with the reason; earned, own-cells-kept and pending ones stay out'
);
select is(
  (select flags::text from public.my_inbox() where id = 'aaaaaaaa-0000-4000-8000-000000000002'),
  '{vehicle_speed}',
  'a flagged row carries its flags'
);
select ok(
  (select distance_m > 0 and moving_s >= 0 from public.my_inbox() where id = 'aaaaaaaa-0000-4000-8000-000000000003'),
  'a row carries its distance and moving time'
);

-- Rename
select is(
  public.rename_activity('aaaaaaaa-0000-4000-8000-000000000005', '  Lunch walk  '),
  'Lunch walk',
  'rename trims and returns the stored name'
);
select is(
  (select name from public.my_activities(search => 'lunch')),
  'Lunch walk',
  'the new name is searchable'
);
select throws_ok(
  $$ select public.rename_activity('aaaaaaaa-0000-4000-8000-000000000005', '   ') $$,
  '22023', null, 'a blank name is refused'
);
select throws_ok(
  $$ select public.rename_activity('aaaaaaaa-0000-4000-8000-000000000005', repeat('x', 81)) $$,
  '22023', null, 'an 81-character name is refused'
);
select is(
  public.rename_activity('aaaaaaaa-0000-4000-8000-000000000005', repeat('x', 80)),
  repeat('x', 80),
  '80 characters is fine'
);
select throws_ok(
  $$ select public.rename_activity('bbbbbbbb-0000-4000-8000-000000000008', 'Mine now') $$,
  'P0002', null, 'someone else''s activity cannot be renamed'
);

-- Dismiss
select is(public.dismiss_inbox(array['aaaaaaaa-0000-4000-8000-000000000003'::uuid]), 1, 'dismiss one');
select ok(
  not exists (select 1 from public.my_inbox() where id = 'aaaaaaaa-0000-4000-8000-000000000003'),
  'a dismissed activity leaves the inbox'
);
select is(
  public.dismiss_inbox(array['bbbbbbbb-0000-4000-8000-000000000008'::uuid,
                             'aaaaaaaa-0000-4000-8000-000000000006'::uuid]), 0,
  'someone else''s activity, or one still being captured, is not dismissed'
);
select throws_ok(
  $$ select public.dismiss_inbox(array(select gen_random_uuid() from generate_series(1, 101))) $$,
  '22023', null, 'at most 100 ids at once'
);
select is(public.dismiss_inbox(), 4, 'dismiss all dismisses what is left');
select is((select count(*)::integer from public.my_inbox()), 0, 'the inbox is empty');

-- As Bob: his inbox is his own -----------------------------------------------------------------------------------
select set_config('request.jwt.claims',
                  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select results_eq(
  $$ select id, name from public.my_inbox() $$,
  $$ values ('bbbbbbbb-0000-4000-8000-000000000008'::uuid, 'Morning run'::text) $$,
  'Bob''s inbox: his activity, undismissed and unrenamed by Alice'
);

reset role;
select private.requeue_capture('aaaaaaaa-0000-4000-8000-000000000003');
select is(
  (select inbox_dismissed_at from public.activities where id = 'aaaaaaaa-0000-4000-8000-000000000003'),
  null,
  'a re-queued capture clears the dismissal (a new outcome can come back)'
);
select ok(
  (select inbox_dismissed_at is not null from public.activities where id = 'aaaaaaaa-0000-4000-8000-000000000004'),
  'other dismissals stay'
);

select * from finish();
rollback;
