-- UI rework R3: inbox cards show each activity's distance and moving time (the player's own numbers, as in
-- my_activities). Step 20's my_inbox plus distance_m and moving_s; the return type changes, so it is recreated.

drop function public.my_inbox();

create function public.my_inbox()
returns table (
  id uuid,
  type public.activity_type,
  started_at timestamptz,
  name text,
  reason public.inbox_reason,
  flags public.activity_flag[],
  distance_m double precision,
  moving_s integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id, i.type, i.started_at, i.name, i.reason, i.flags, i.distance_m, i.moving_s
    from (
      select a.id, a.type, a.started_at, a.name, a.flags, a.distance_m, a.moving_s::integer as moving_s,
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
  'The caller''s activities that earned nothing and are not dismissed, newest first (up to 100), with the reason, '
  'distance and moving time.';

revoke all on function public.my_inbox() from public, anon;
grant execute on function public.my_inbox() to authenticated;
