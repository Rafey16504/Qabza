-- Privacy zones, route simplification and raw-trail retention (step 14, game-design.md §5): zone limits and
-- ownership, fixes stripped at upload, capture never claiming inside a zone, a new zone cleaning up stored data,
-- retention keeping the route and stats, and the data export.
begin;
select plan(35);

-- Privileges ---------------------------------------------------------------------------------------------------
select ok(
  has_any_column_privilege('authenticated', 'public.privacy_zones', 'select')
    and has_table_privilege('authenticated', 'public.privacy_zones', 'delete')
    and not has_table_privilege('authenticated', 'public.privacy_zones', 'insert')
    and not has_table_privilege('authenticated', 'public.privacy_zones', 'update'),
  'players read and delete zones; adding goes through add_privacy_zone'
);
select ok(
  not has_table_privilege('anon', 'public.privacy_zones', 'select')
    and not has_function_privilege('anon', 'public.add_privacy_zone(double precision, double precision, integer, text)',
                                   'execute')
    and not has_function_privilege('anon', 'public.export_my_data()', 'execute'),
  'anon gets nothing'
);
select ok(
  (select prosecdef from pg_proc where oid = 'private.add_privacy_zone(double precision, double precision, integer, text)'::regprocedure)
    and not (select prosecdef from pg_proc
              where oid = 'public.add_privacy_zone(double precision, double precision, integer, text)'::regprocedure)
    and not (select prosecdef from pg_proc where oid = 'public.export_my_data()'::regprocedure),
  'only the private zone function is security definer'
);
select isnt_empty(
  $$select 1 from cron.job where jobname = 'expire-raw-trails' and command like '%private.expire_raw_trails()%'$$,
  'raw-trail retention runs on a schedule'
);

-- Fixtures -----------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

-- Places in Lahore: H (Alice's home, zoned before she records) and G (zoned after she has recorded through it).
create temp table place (name text primary key, g extensions.geography);
insert into place values
  ('H', extensions.st_point(74.35, 31.52, 4326)::extensions.geography),
  ('G', extensions.st_point(74.38, 31.55, 4326)::extensions.geography);
grant select on place to authenticated;

-- A walk heading east: n fixes 1.4 m and 1 s apart starting `west_m` west of `p` (offset `north_m`), ending at t_end.
create function pg_temp.walk(
  p_owner uuid, p_place text, p_west_m double precision, p_n integer,
  p_north_m double precision default 0, p_end timestamptz default '2025-11-30 11:00+00'
)
returns uuid
language plpgsql
as $$
declare
  start_pt extensions.geography;
  t0 double precision := extract(epoch from p_end) * 1000 - (p_n - 1) * 1000;
  line extensions.geometry;
  id uuid;
begin
  select extensions.st_project(extensions.st_project(place.g, p_west_m, radians(270)), p_north_m, radians(0))
    into start_pt from place where name = p_place;
  select extensions.st_makeline(
           extensions.st_makepointm(extensions.st_x(p::extensions.geometry), extensions.st_y(p::extensions.geometry),
                                    t0 + g * 1000)
           order by g)
    into line
    from generate_series(0, p_n - 1) g, extensions.st_project(start_pt, g * 1.4, radians(90)) p;
  insert into public.activities
    (owner_id, client_id, type, started_at, ended_at, trail, accuracies_m, point_count, distance_m)
  values (p_owner, gen_random_uuid(), 'walk', to_timestamp(t0 / 1000), p_end,
          extensions.st_multi(extensions.st_setsrid(line, 4326))::extensions.geography,
          array_fill(5::real, array[p_n]), p_n, extensions.st_length(line::extensions.geography))
  returning activities.id into id;
  return id;
end;
$$;

-- An owner's cells whose centre is within r of a place.
create function pg_temp.cells_near(p_owner uuid, p_place text, p_r double precision)
returns integer
language sql
as $$
  select count(*)::integer
    from public.cells c, place
   where place.name = p_place and c.owner_id = p_owner
     and extensions.st_dwithin(
           extensions.st_transform(extensions.st_setsrid(extensions.st_makepoint((c.cx + 0.5) * 10, (c.cy + 0.5) * 10),
                                                         private.grid_srid()), 4326)::extensions.geography,
           place.g, p_r, false);
$$;

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;

-- Zone limits ----------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_ok($$select public.add_privacy_zone(31.5, 74.3, 99)$$, '22023', 'zone radius out of range',
                 'a zone smaller than 100 m is refused');
select throws_ok($$select public.add_privacy_zone(31.5, 74.3, 1001)$$, '22023', 'zone radius out of range',
                 'a zone larger than 1000 m is refused');
select throws_ok($$select public.add_privacy_zone(31.5, 74.3, 200, repeat('x', 41))$$, '22023',
                 'zone label too long', 'a label over 40 characters is refused');
select throws_ok($$select public.add_privacy_zone(91, 74.3, 200)$$, '22023', 'zone centre out of range',
                 'a centre off the globe is refused');
select lives_ok(
  $$select public.add_privacy_zone(-10 - i, 10, 100, 'Zone ' || i) from generate_series(1, 5) i$$,
  'a player can add five zones'
);
select throws_ok($$select public.add_privacy_zone(-30, 10, 100)$$, '23514', 'at most 5 privacy zones',
                 'a sixth zone is refused');

-- Alice zones her home before recording.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select is((select count(*)::integer from public.privacy_zones), 0, 'a player sees only their own zones');
delete from public.privacy_zones;
reset role;
select is((select count(*)::integer from public.privacy_zones where owner_id = '22222222-2222-4222-8222-222222222222'),
          5, 'nobody can delete another player''s zones');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok($$select public.add_privacy_zone(31.52, 74.35, 100, ' Home ')$$, 'Alice zones her home');
select is((select label from public.privacy_zones), 'Home', 'the label is trimmed');
reset role;

-- Upload: fixes inside a zone are never stored ---------------------------------------------------------------------
-- A1: 400 m straight through home (287 fixes). A2: 60 m entirely inside the zone.
insert into ids values
  ('A1', pg_temp.walk('11111111-1111-4111-8111-111111111111', 'H', 200, 287)),
  ('A2', pg_temp.walk('11111111-1111-4111-8111-111111111111', 'H', 30, 44));

select ok(
  (select not extensions.st_dwithin(a.trail, place.g, 100, false) from public.activities a, place
    where a.id = (select id from ids where name = 'A1') and place.name = 'H'),
  'no stored fix lies inside the zone'
);
select results_eq(
  $$select extensions.st_numgeometries(trail::extensions.geometry), cardinality(accuracies_m) = point_count,
           point_count < 287
      from public.activities where id = (select id from ids where name = 'A1')$$,
  $$values (2, true, true)$$,
  'the trail is split at the zone and the accuracies follow the kept fixes'
);
select is(
  (select moving_s from public.activities where id = (select id from ids where name = 'A1')),
  286::double precision,
  'moving time counts the whole walk, zone included'
);
select ok(
  (select not extensions.st_dwithin(a.route, place.g, 100, false)
      and extensions.st_npoints(a.route::extensions.geometry) < a.point_count
     from public.activities a, place
    where a.id = (select id from ids where name = 'A1') and place.name = 'H'),
  'the route is simplified and stays out of the zone'
);
select results_eq(
  $$select trail is null, accuracies_m is null, route is null, point_count
      from public.activities where id = (select id from ids where name = 'A2')$$,
  $$values (true, true, true, 0)$$,
  'a walk entirely inside a zone keeps no trail or route'
);

-- Capture: no cell inside a zone -----------------------------------------------------------------------------------
select private.capture_activity((select id from ids where name = 'A1'));
select is(pg_temp.cells_near('11111111-1111-4111-8111-111111111111', 'H', 100), 0,
          'capture claims no cell with its centre inside the zone');
select ok(pg_temp.cells_near('11111111-1111-4111-8111-111111111111', 'H', 200) > 0,
          'the walk still earns cells outside the zone');
select ok(private.try_lock_capture_regions((select id from ids where name = 'A2')),
          'an activity with no stored trail needs no region lock');
select is((select count(*)::integer from private.capture_activity((select id from ids where name = 'A2'))
            where captured + kept + taken + too_late = 0), 1,
          'and is captured as nothing');

-- Adding a zone cleans up what is already stored -------------------------------------------------------------------
-- A3: Alice walks through G; Bob walks 50 m north of her (inside the future zone) before she zones it.
insert into ids values
  ('A3', pg_temp.walk('11111111-1111-4111-8111-111111111111', 'G', 200, 287)),
  ('B1', pg_temp.walk('22222222-2222-4222-8222-222222222222', 'G', 200, 287, 50));
select private.capture_activity((select id from ids where name = 'A3'));
select private.capture_activity((select id from ids where name = 'B1'));
create temp table before as
  select pg_temp.cells_near('11111111-1111-4111-8111-111111111111', 'G', 100) as alice_in,
         pg_temp.cells_near('22222222-2222-4222-8222-222222222222', 'G', 100) as bob_in;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select public.add_privacy_zone(31.55, 74.38, 100);
reset role;

select ok((select alice_in > 0 from before), 'Alice held cells there before the zone');
select is(pg_temp.cells_near('11111111-1111-4111-8111-111111111111', 'G', 100), 0,
          'a new zone releases the player''s cells inside it');
select is(pg_temp.cells_near('22222222-2222-4222-8222-222222222222', 'G', 100), (select bob_in from before),
          'other players'' cells inside the zone are untouched');
-- The clipped route ends on the zone's edge (the buffer polygon, measured on the spheroid), hence 99.5 m.
select ok(
  (select not extensions.st_dwithin(a.trail, place.g, 100, false)
      and not extensions.st_dwithin(a.route, place.g, 99.5)
      and cardinality(a.accuracies_m) = a.point_count
     from public.activities a, place
    where a.id = (select id from ids where name = 'A3') and place.name = 'G'),
  'a new zone strips the stored trail and route'
);
select ok(
  not exists (
    select 1 from private.territories t, place
     where place.name = 'G' and t.owner_id = '11111111-1111-4111-8111-111111111111'
       and extensions.st_dwithin(t.geom::extensions.geography, place.g, 60, false)
  ),
  'the territory around the zone is rebuilt without it'
);

-- Retention ------------------------------------------------------------------------------------------------------
-- A1 is old and captured (no job); A3 is old but still queued; A4 is recent.
insert into ids values
  ('A4', pg_temp.walk('11111111-1111-4111-8111-111111111111', 'H', 600, 50, 0, now()));
delete from private.capture_jobs where activity_id in (select id from ids where name in ('A1', 'A4'));
select private.expire_raw_trails();

select results_eq(
  $$select i.name, a.trail is null, a.accuracies_m is null, a.route is null
      from public.activities a join ids i using (id) where i.name in ('A1', 'A3', 'A4') order by i.name$$,
  $$values ('A1', true, true, false), ('A3', false, false, false), ('A4', false, false, false)$$,
  'only old, fully captured raw trails are deleted; every route stays'
);
select throws_ok(
  format('select private.requeue_capture(%L)', (select id from ids where name = 'A1')),
  '55000', null, 'an activity whose raw trail is gone cannot be re-captured'
);

-- History and export -----------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select results_eq(
  $$select moving_s, trail ->> 'type' from public.my_activity((select id from ids where name = 'A1'))$$,
  $$values (286::double precision, 'MultiLineString')$$,
  'history keeps moving time and the route after the raw trail is gone'
);
select is(
  (select trail is null from public.my_activity((select id from ids where name = 'A2'))), true,
  'history has no route for an activity hidden by a zone'
);

create temp table export as select public.export_my_data() as doc;
select results_eq(
  $$select json_array_length(doc -> 'activities'), json_array_length(doc -> 'privacy_zones'),
           json_array_length(doc -> 'cells') = (select count(*) from public.cells)::integer
      from export$$,
  $$values (4, 2, true)$$,
  'the export holds the player''s own activities, zones and cells'
);
select results_eq(
  $$select e ->> 'id' = (select id::text from ids where name = 'A3'),
           json_array_length(e -> 'raw_fixes' -> 0 -> 0)
      from export, json_array_elements(doc -> 'activities') e
     where e ->> 'id' in (select id::text from ids where name in ('A1', 'A3')) and e -> 'raw_fixes' is not null
       and json_typeof(e -> 'raw_fixes') = 'array'$$,
  $$values (true, 4)$$,
  'raw fixes are exported while kept ([lng, lat, time, accuracy]); expired ones are not'
);
reset role;

-- Account deletion -------------------------------------------------------------------------------------------------
delete from auth.users where id = '22222222-2222-4222-8222-222222222222';
select is((select count(*)::integer from public.privacy_zones where owner_id = '22222222-2222-4222-8222-222222222222'),
          0, 'zones go with the account');

select * from finish();
rollback;
