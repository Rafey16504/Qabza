-- Activities: one row per uploaded trail. Raw trails and their timestamps are private to their owner
-- (game-design.md §5); capture (step 8+) reads them server-side and other players only ever see territory.

create type public.activity_type as enum ('walk', 'run', 'cycle');
-- pending: uploaded, waiting for the capture worker (step 10); rejected: the worker refused it (anti-cheat, step 15).
create type public.activity_status as enum ('pending', 'processing', 'done', 'rejected');

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  -- The phone's local activity id: re-uploading the same one is a no-op (offline retries, lost responses).
  client_id uuid not null,
  type public.activity_type not null,
  status public.activity_status not null default 'pending',
  started_at timestamptz not null,
  ended_at timestamptz not null,
  -- One line per recorded segment (a pause starts a new one, so a pause is never bridged). M = fix time in epoch ms.
  -- Single-fix segments are dropped: they can't form a line and earn nothing.
  trail extensions.geography(MultiLineStringM, 4326) not null,
  -- Reported GPS accuracy per fix, in the trail's point order (null when the phone gave none). Capture drops
  -- inaccurate fixes; device speed isn't stored, the server derives speed from the fixes themselves.
  accuracies_m real[] not null,
  point_count integer not null check (point_count >= 2),
  -- Server-computed length of the raw trail (sum of segments, geodesic). Capture filtering comes later.
  distance_m double precision not null check (distance_m >= 0),
  created_at timestamptz not null default now(),
  unique (owner_id, client_id),
  check (ended_at >= started_at),
  check (cardinality(accuracies_m) = point_count)
);

comment on table public.activities is
  'Uploaded activity trails. Owner-only; written only through public.upload_activity().';

create index activities_trail_idx on public.activities using gist (trail);

alter table public.activities enable row level security;

-- Clients read their own rows and never write directly: inserts go through upload_activity (validation and
-- distance are computed server-side), status changes belong to the capture worker.
revoke all on table public.activities from anon, authenticated;
grant select on table public.activities to authenticated;

create policy "activities: owner can read"
  on public.activities for select
  to authenticated
  using ((select auth.uid()) = owner_id);

-- Parses an upload's points (the shared trailUploadSchema's point shape) into rows. Casts reject non-numeric
-- values (22P02); missing keys become null and fail insert_activity's checks.
create function private.upload_points(points jsonb)
returns table (
  ord bigint, seg integer, ts_ms bigint, lat double precision, lng double precision, accuracy_m real
)
language sql
immutable
security invoker
set search_path = ''
as $$
  select t.ord, (t.e ->> 'segment')::integer, (t.e ->> 'tsMs')::bigint, (t.e ->> 'lat')::double precision,
         (t.e ->> 'lng')::double precision, (t.e ->> 'accuracyM')::real
    from jsonb_array_elements(points) with ordinality as t (e, ord);
$$;

revoke all on function private.upload_points(jsonb) from public, anon, authenticated;

-- Security definer, stated reason: clients hold no insert privilege on activities, so this function is the only
-- write path and status, distance and owner can't be forged with a direct REST insert. It takes no user id and
-- only ever inserts for auth.uid(). Lives in the unexposed private schema; reached through public.upload_activity.
create function private.insert_activity(
  p_client_id uuid,
  p_type public.activity_type,
  p_started_at_ms bigint,
  p_ended_at_ms bigint,
  p_points jsonb
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- Six hours at one fix a second; matches maxUploadPoints in packages/shared.
  max_points constant integer := 21600;
  max_duration constant interval := interval '24 hours';
  clock_skew constant interval := interval '5 minutes';
  caller uuid := (select auth.uid());
  started timestamptz;
  ended timestamptz;
  n integer;
  bad integer;
  line extensions.geography;
  accuracies real[];
  kept integer;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- Idempotency first: a retry of an accepted upload returns the stored row, whatever it sends this time.
  return query
    select a.id, a.status, a.distance_m from public.activities a
     where a.owner_id = caller and a.client_id = p_client_id;
  if found then
    return;
  end if;

  if p_client_id is null or p_type is null or p_started_at_ms is null or p_ended_at_ms is null then
    raise exception 'missing activity fields' using errcode = '22023';
  end if;
  started := to_timestamp(p_started_at_ms / 1000.0);
  ended := to_timestamp(p_ended_at_ms / 1000.0);
  if ended < started or ended - started > max_duration or ended > now() + clock_skew then
    raise exception 'activity times out of range' using errcode = '22023';
  end if;

  if p_points is null or jsonb_typeof(p_points) <> 'array' then
    raise exception 'points must be an array' using errcode = '22023';
  end if;
  n := jsonb_array_length(p_points);
  if n < 2 or n > max_points then
    raise exception 'point count % out of range', n using errcode = '22023';
  end if;

  -- Fixes in order: time strictly increases, segments never go back, everything inside the activity's span.
  select count(*) into bad
    from (
      select p.*, lag(p.ts_ms) over w as prev_ts, lag(p.seg) over w as prev_seg
        from private.upload_points(p_points) p
      window w as (order by p.ord)
    ) q
   where q.seg is null or q.seg < 0 or q.ts_ms is null or q.lat is null or q.lng is null
      or q.lat not between -90 and 90 or q.lng not between -180 and 180
      or (q.accuracy_m is not null and (q.accuracy_m < 0 or q.accuracy_m = 'NaN'))
      or q.ts_ms < p_started_at_ms or q.ts_ms > p_ended_at_ms
      or q.ts_ms <= q.prev_ts or q.seg < q.prev_seg;
  if bad > 0 then
    raise exception '% invalid points', bad using errcode = '22023';
  end if;

  with pts as (
    select * from private.upload_points(p_points)
  ), segs as (
    select p.seg from pts p group by p.seg having count(*) >= 2
  ), lines as (
    select p.seg,
           extensions.st_makeline(
             extensions.st_setsrid(extensions.st_makepointm(p.lng, p.lat, p.ts_ms), 4326) order by p.ord
           ) as geom
      from pts p join segs using (seg)
     group by p.seg
  )
  select extensions.st_multi(extensions.st_collect(l.geom order by l.seg))::extensions.geography
    into line
    from lines l;
  with pts as (
    select * from private.upload_points(p_points)
  )
  select array_agg(p.accuracy_m order by p.ord), count(*)
    into accuracies, kept
    from pts p
   where p.seg in (select p2.seg from pts p2 group by p2.seg having count(*) >= 2);
  if line is null then
    raise exception 'no segment has two fixes' using errcode = '22023';
  end if;

  return query
    insert into public.activities as a
      (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
    values
      (caller, p_client_id, p_type, started, ended, line, accuracies, kept, extensions.st_length(line))
    on conflict (owner_id, client_id) do nothing
    returning a.id, a.status, a.distance_m;
  if not found then
    -- A concurrent retry won the insert: return its row.
    return query
      select a.id, a.status, a.distance_m from public.activities a
       where a.owner_id = caller and a.client_id = p_client_id;
  end if;
end;
$$;

comment on function private.insert_activity(uuid, public.activity_type, bigint, bigint, jsonb) is
  'Validates and stores the caller''s trail upload. Only reachable through public.upload_activity().';

revoke all on function private.insert_activity(uuid, public.activity_type, bigint, bigint, jsonb)
  from public, anon, authenticated;
grant execute on function private.insert_activity(uuid, public.activity_type, bigint, bigint, jsonb)
  to authenticated;

-- Data API entry point: supabase.rpc('upload_activity', {...}). Idempotent per client_id.
create function public.upload_activity(
  client_id uuid,
  activity_type public.activity_type,
  started_at_ms bigint,
  ended_at_ms bigint,
  points jsonb
)
returns table (id uuid, status public.activity_status, distance_m double precision)
language sql
security invoker
set search_path = ''
as $$
  select * from private.insert_activity(client_id, activity_type, started_at_ms, ended_at_ms, points);
$$;

comment on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb) is
  'Uploads a finished activity trail for the signed-in player; re-uploading the same client_id returns the stored row.';

revoke all on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb)
  from public, anon, authenticated;
grant execute on function public.upload_activity(uuid, public.activity_type, bigint, bigint, jsonb)
  to authenticated;
