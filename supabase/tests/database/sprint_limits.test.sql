-- Step 47: sprints aren't vehicles. A 60 s or 3 min sprint at 2 min/km (8.3 m/s) and intervals raise nothing on any
-- on-foot type; a slow car is still caught (5 min window), with or without the phone saying "on foot". Hybrid has run's
-- limits, and the phone's foot hints set activities.motion_on_foot at upload.
begin;
select plan(16);

-- Config --------------------------------------------------------------------------------------------------------
select is(
  (select array_agg(activity_type || ':' || max_speed_mps || '/' || max_jump_m || '/' || vehicle_speed_mps || '/'
                    || vehicle_speed_on_foot_mps || '/' || long_vehicle_speed_mps || '/' || long_vehicle_window_s
                    order by activity_type)
     from private.capture_config),
  array['walk:12.5/150/8.5/9.5/7/300', 'run:12.5/150/8.5/9.5/7/300', 'hybrid:12.5/150/8.5/9.5/7/300',
        'cycle:20/300/13/13/13/300'],
  'on-foot types share the sprint limits; cycle keeps its own'
);
select is(
  (select to_jsonb(h) - 'activity_type' from private.capture_config h where h.activity_type = 'hybrid'),
  (select to_jsonb(r) - 'activity_type' from private.capture_config r where r.activity_type = 'run'),
  'hybrid has exactly run''s tuning'
);
select ok(
  not has_column_privilege('authenticated', 'public.activities', 'motion_on_foot', 'update')
    and not has_column_privilege('authenticated', 'public.activities', 'motion_on_foot', 'insert'),
  'clients cannot set the on-foot hint directly'
);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');

-- Fixture builder: n fixes one second apart heading east; dist(i) is the distance along the way at fix i ------------
create temporary table pts (act text, i integer, lng double precision, lat double precision, ts_ms bigint);

create function pg_temp.route(p_act text, p_n integer, p_dist text)
returns void
language plpgsql
as $$
begin
  execute format($f$
    insert into pts (act, i, lng, lat, ts_ms)
    select %L, i, extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
           1764500000000 + i * 1000::bigint
      from generate_series(0, %s - 1) i,
           extensions.st_project(extensions.st_point(74.3, 31.5, 4326)::extensions.geography, (%s), radians(90)) p
  $f$, p_act, p_n, p_dist);
end;
$$;

create function pg_temp.store(p_act text, p_type public.activity_type, p_on_foot boolean default false)
returns uuid
language sql
as $$
  with trail as (
    select extensions.st_setsrid(extensions.st_multi(
             extensions.st_makeline(extensions.st_makepointm(lng, lat, ts_ms) order by i)), 4326) g
      from pts where act = p_act
  )
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m, motion_on_foot)
  select '11111111-1111-4111-8111-111111111111', gen_random_uuid(), p_type,
         to_timestamp((select min(ts_ms) from pts where act = p_act) / 1000.0),
         to_timestamp((select max(ts_ms) from pts where act = p_act) / 1000.0),
         trail.g::extensions.geography,
         (select array_agg(5::real order by i) from pts where act = p_act),
         (select count(*) from pts where act = p_act),
         extensions.st_length(trail.g::extensions.geography),
         p_on_foot
    from trail
  returning id;
$$;

create temporary table acts (name text primary key, id uuid);

create function pg_temp.flags(p_name text)
returns public.activity_flag[]
language sql
as $$
  select a.flags from public.activities a join acts n on n.id = a.id where n.name = p_name;
$$;

-- Share of the trail's length clean_trail keeps, to 0.1 (1 = nothing dropped as cheating or a jump; standing jitter thins
-- fixes but not the length of a straight line), and its pieces.
create function pg_temp.kept(p_name text)
returns text
language sql
as $$
  select count(c.*) || ' piece(s), ' || round(coalesce(sum(extensions.st_length(c.geom::extensions.geography)), 0)::numeric
                                      / max(a.distance_m)::numeric, 1)
    from acts n join public.activities a on a.id = n.id left join private.clean_trail(n.id) c on true
   where n.name = p_name;
$$;


-- Sprints: walk 2 min at 1.4 m/s, sprint at 8.3 m/s, walk 2 min ---------------------------------------------------
select pg_temp.route('sprint60', 300,
  '1.4 * least(i, 120) + 8.3 * greatest(0, least(i, 180) - 120) + 1.4 * greatest(0, i - 180)');
select pg_temp.route('sprint180', 420,
  '1.4 * least(i, 120) + 8.3 * greatest(0, least(i, 300) - 120) + 1.4 * greatest(0, i - 300)');
insert into acts values
  ('sprint60 walk', pg_temp.store('sprint60', 'walk')),
  ('sprint60 run', pg_temp.store('sprint60', 'run')),
  ('sprint180 walk', pg_temp.store('sprint180', 'walk')),
  ('sprint180 hybrid', pg_temp.store('sprint180', 'hybrid'));
select is(
  (select array_agg(n || ':' || pg_temp.flags(n)::text order by n)
     from unnest(array['sprint60 walk', 'sprint60 run', 'sprint180 walk', 'sprint180 hybrid']) n),
  array['sprint180 hybrid:{}', 'sprint180 walk:{}', 'sprint60 run:{}', 'sprint60 walk:{}'],
  'a 60 s and a 3 min sprint at 8.3 m/s raise no flag, recorded as a walk, run or hybrid'
);
select is(pg_temp.kept('sprint60 walk'), '1 piece(s), 1.0', 'clean_trail keeps the whole 60 s sprint walk');
select is(pg_temp.kept('sprint180 walk'), '1 piece(s), 1.0', 'clean_trail keeps the whole 3 min sprint walk');

-- An elite 60 s at 9 m/s: passes when the phone said on foot, too fast for a sprint without that evidence.
select pg_temp.route('fast60', 300,
  '1.4 * least(i, 120) + 9.0 * greatest(0, least(i, 180) - 120) + 1.4 * greatest(0, i - 180)');
insert into acts values
  ('fast60 foot', pg_temp.store('fast60', 'run', true)),
  ('fast60 bare', pg_temp.store('fast60', 'run'));
select is(pg_temp.flags('fast60 foot'), '{}'::public.activity_flag[], '9 m/s for a minute passes with the on-foot hint');
select is(pg_temp.flags('fast60 bare'), '{vehicle_speed}'::public.activity_flag[],
  '9 m/s for a minute without motion evidence is vehicle speed');

-- Intervals: 8 × (60 s at 8 m/s, 60 s jog at 2 m/s), as a hybrid --------------------------------------------------
select pg_temp.route('intervals', 960,
  '(i / 120) * 600 + case when i % 120 < 60 then 8.0 * (i % 120) else 480 + 2.0 * (i % 120 - 60) end');
insert into acts values ('intervals', pg_temp.store('intervals', 'hybrid'));
select is(pg_temp.flags('intervals'), '{}'::public.activity_flag[], 'sprint intervals raise no flag');
select is(pg_temp.kept('intervals'), '1 piece(s), 1.0', 'clean_trail keeps the whole intervals');

-- A sprint start: standing to 8.3 m/s within a few seconds is no impossible acceleration.
select pg_temp.route('start', 200,
  'case when i < 60 then 0.0 when i < 64 then 8.3 * (i - 60) * (i - 60) / 8.0 else 16.6 + 8.3 * (i - 64) end');
insert into acts values ('start', pg_temp.store('start', 'run'));
select is(pg_temp.flags('start'), '{}'::public.activity_flag[], 'a hard sprint start is no impossible acceleration');

-- Slow car: 10 min at 30 km/h (8.3 m/s, under every 60 s limit) --------------------------------------------------
select pg_temp.route('slowcar', 600, 'i * 8.33');
insert into acts values
  ('slowcar hybrid', pg_temp.store('slowcar', 'hybrid')),
  ('slowcar foot', pg_temp.store('slowcar', 'walk', true));
select is(pg_temp.flags('slowcar hybrid'), '{vehicle_speed}'::public.activity_flag[],
  'a 10 min drive at 30 km/h is caught by the 5 min window');
select is(pg_temp.flags('slowcar foot'), '{vehicle_speed}'::public.activity_flag[],
  'a forged on-foot hint does not let the slow drive through');
select is(pg_temp.kept('slowcar hybrid'), '0 piece(s), 0.0', 'clean_trail keeps nothing of the slow drive');

-- Upload: foot hints set motion_on_foot only when every kept segment has one -----------------------------------------
create function pg_temp.payload()
returns jsonb
language sql
as $$
  select jsonb_agg(jsonb_build_object(
           'tsMs', 1764500000000 + i * 1000, 'lat', 31.6 + i * 0.00002, 'lng', 74.3, 'accuracyM', 5,
           'speedMps', 2.2, 'segment', i / 50, 'mocked', false) order by i)
    from generate_series(0, 99) i;
$$;
create temporary table uploads (name text primary key, motion jsonb);
insert into uploads values
  ('both', '[{"segment": 0, "kind": "foot"}, {"segment": 1, "kind": "foot"}]'),
  ('one', '[{"segment": 0, "kind": "foot"}]'),
  ('cycling', '[{"segment": 0, "kind": "foot"}, {"segment": 1, "kind": "cycling"}]'),
  ('none', null);
grant select on uploads to authenticated;

set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
create temporary table uploaded (name text primary key, id uuid);
grant all on uploaded to authenticated;
insert into uploaded
select u.name, r.id
  from uploads u,
       public.upload_activity(gen_random_uuid(), 'hybrid', 1764500000000, 1764500099000, pg_temp.payload(), u.motion) r;
reset role;

select is(
  (select array_agg(u.name || ':' || a.motion_on_foot order by u.name)
     from uploaded u join public.activities a on a.id = u.id),
  array['both:true', 'cycling:false', 'none:false', 'one:false'],
  'motion_on_foot is set only when the phone said foot for every segment'
);
select is(
  (select array_agg(distinct a.type::text) from uploaded u join public.activities a on a.id = u.id),
  array['hybrid'],
  'a hybrid activity uploads'
);

select * from finish();
rollback;
