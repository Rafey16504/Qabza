-- Recording flow v2 (step 19): name + note stored owner-only, per-segment motion hints at upload (a vehicle segment is
-- dropped and flagged phone_vehicle, never punished further), and the history RPCs returning name / note.
begin;
select plan(17);

select ok(
  'phone_vehicle' = any (enum_range(null::public.activity_flag)::text[]),
  'phone_vehicle is an activity flag'
);
select ok(
  not has_column_privilege('authenticated', 'public.activities', 'name', 'update')
    and not has_column_privilege('authenticated', 'public.activities', 'note', 'update'),
  'clients cannot write name or note directly (only through the upload)'
);

insert into auth.users (id, email)
values ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
       ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

-- 30 fixes heading north: segment 0 for i < 10, 1 for 10..19, 2 for 20..29.
create function pg_temp.payload()
returns jsonb
language sql
as $$
  select jsonb_agg(jsonb_build_object(
           'tsMs', 1764500000000 + i * 1000, 'lat', 31.6 + i * 0.00001, 'lng', 74.3, 'accuracyM', 5,
           'speedMps', 1.1, 'segment', i / 10) order by i)
    from generate_series(0, 29) i
$$;

set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

create temporary table uploaded (label text primary key, id uuid, distance_m double precision);

insert into uploaded
select 'plain', r.id, r.distance_m
  from public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500029000, pg_temp.payload()) r;
insert into uploaded
select 'hinted', r.id, r.distance_m
  from public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500029000, pg_temp.payload(),
         '[{"segment":0,"kind":"foot"},{"segment":1,"kind":"vehicle"},{"segment":2,"kind":"cycling"}]',
         '  Evening walk  ', 'Felt good') r;
insert into uploaded
select 'all_vehicle', r.id, r.distance_m
  from public.upload_activity(gen_random_uuid(), 'run', 1764500000000, 1764500029000, pg_temp.payload(),
         '[{"segment":0,"kind":"vehicle"},{"segment":1,"kind":"vehicle"},{"segment":2,"kind":"vehicle"}]',
         '', '   ') r;

select is(
  (select a.flags::text from public.activities a where a.id = (select id from uploaded where label = 'plain')),
  '{}',
  'no hints: no flag'
);
select is(
  (select row(a.flags::text, a.point_count, extensions.st_numgeometries(a.trail::extensions.geometry))
     from public.activities a where a.id = (select id from uploaded where label = 'hinted')),
  row('{phone_vehicle}'::text, 20, 2),
  'the vehicle segment is dropped and flagged; foot and cycling segments are kept'
);
select cmp_ok(
  (select distance_m from uploaded where label = 'hinted'), '<', (select distance_m from uploaded where label = 'plain'),
  'the vehicle segment adds no distance'
);
select is(
  (select row(a.name, a.note) from public.activities a where a.id = (select id from uploaded where label = 'hinted')),
  row('Evening walk'::text, 'Felt good'::text),
  'name is trimmed and stored with the note'
);
select is(
  (select row(a.point_count, a.trail is null, a.flags::text, a.name is null, a.note is null)
     from public.activities a where a.id = (select id from uploaded where label = 'all_vehicle')),
  row(0, true, '{phone_vehicle}'::text, true, true),
  'an all-vehicle upload is stored without a trail, flagged; blank name and note become none'
);

select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500029000, pg_temp.payload(),
                                  '[{"segment":0,"kind":"bus"}]')$$,
  '22023', null,
  'an unknown motion kind is refused'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500029000, pg_temp.payload(),
                                  '{"segment":0}')$$,
  '22023', null,
  'motion must be an array'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500029000, pg_temp.payload(),
                                  null, repeat('x', 81))$$,
  '22023', null,
  'a name over 80 characters is refused'
);
select throws_ok(
  $$select public.upload_activity(gen_random_uuid(), 'walk', 1764500000000, 1764500029000, pg_temp.payload(),
                                  null, 'ok', repeat('x', 501))$$,
  '22023', null,
  'a note over 500 characters is refused'
);

-- A retry returns the stored row and changes nothing (name included).
select is(
  (select r.id from public.upload_activity(
     (select client_id from public.activities where id = (select id from uploaded where label = 'hinted')),
     'walk', 1764500000000, 1764500029000, pg_temp.payload(), null, 'Other name') r),
  (select id from uploaded where label = 'hinted'),
  'a retry returns the stored activity'
);
select is(
  (select name from public.activities where id = (select id from uploaded where label = 'hinted')),
  'Evening walk',
  'a retry does not rename it'
);

select is(
  (select name from public.my_activities() where id = (select id from uploaded where label = 'hinted')),
  'Evening walk',
  'my_activities returns the name'
);
select is(
  (select row(name, note) from public.my_activity((select id from uploaded where label = 'hinted'))),
  row('Evening walk'::text, 'Felt good'::text),
  'my_activity returns name and note'
);
select is(
  (select count(*)::integer from json_array_elements(public.export_my_data() -> 'activities') e
    where e ->> 'name' = 'Evening walk' and e ->> 'note' = 'Felt good'),
  1,
  'the export includes name and note'
);

-- Owner-only: another player sees none of it.
select set_config('request.jwt.claims',
                  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is(
  (select count(*)::integer from public.activities where name is not null or note is not null),
  0,
  'another player cannot read the name or note'
);

select * from finish();
rollback;
