-- Step 54: the trail corridor is about 10 m wide (5.5 m each side) for every activity type, the cell rule unchanged (a
-- cell counts when its centre is inside). A 1 km walk, a 1 km run along a road, a 1 km walk along a grid row and a loop
-- with a tail, built in metres (UTM 43N) with smooth GPS-like noise, run through the same functions capture uses
-- (capture_area + area_cells). At exactly 5 m the walk and the grid-row walk broke into two pieces.
begin;
select plan(10);

select is(
  (select array_agg(corridor_half_width_m order by activity_type) from private.capture_config),
  array[5.5, 5.5, 5.5, 5.5]::double precision[],
  'every activity type has a 5.5 m half width (an 11 m corridor)'
);

create temporary table legs (scn text, seq integer, x double precision, y double precision);

-- Fixes every p_step_m along a polyline of UTM 43N vertices, with up to p_amp_m of smooth sideways noise.
create function pg_temp.track(p_scn text, p_verts double precision[], p_step_m double precision, p_amp_m double precision)
returns void
language plpgsql
as $$
declare
  n integer := array_length(p_verts, 1);
  seg_len double precision;
  dx double precision;
  dy double precision;
  t double precision;
  d double precision := 0;
  s integer := 0;
begin
  for i in 1 .. n - 1 loop
    dx := p_verts[i + 1][1] - p_verts[i][1];
    dy := p_verts[i + 1][2] - p_verts[i][2];
    seg_len := sqrt(dx * dx + dy * dy);
    for k in 0 .. floor(seg_len / p_step_m)::integer - 1 loop
      t := k * p_step_m / seg_len;
      d := d + p_step_m;
      s := s + 1;
      insert into legs values (p_scn, s,
        p_verts[i][1] + t * dx + p_amp_m * (0.6 * sin(d / 37.0) + 0.4 * sin(d / 11.0 + 1.3)),
        p_verts[i][2] + t * dy + p_amp_m * (0.6 * cos(d / 29.0 + 0.7) + 0.4 * sin(d / 13.0 + 2.1)));
    end loop;
  end loop;
  insert into legs values (p_scn, s + 1, p_verts[n][1], p_verts[n][2]);
end;
$$;

select pg_temp.track('walk', array[[430000, 3487000], [430376, 3487137], [430273, 3487419], [430555, 3487522]], 1.4, 4);
select pg_temp.track('row', array[[433000, 3487000], [434000, 3487000]], 1.4, 3);
select pg_temp.track('run', array[[431000, 3487000], [431574, 3487819]], 3.0, 3);
select pg_temp.track('loop_tail',
  array[[432000, 3487000], [432000, 3487200], [432250, 3487200], [432250, 3487450], [432000, 3487450], [432000, 3487200]],
  1.4, 3);

-- Each scenario's capture cells at the configured half-width (walk's row; all rows are equal).
create temporary table claimed as
  with lines as (
    select scn,
           extensions.st_transform(
             extensions.st_setsrid(extensions.st_makeline(extensions.st_makepoint(x, y) order by seq), 32643), 4326
           ) as g
      from legs
     group by scn
  )
  select l.scn, c.cx, c.cy
    from lines l
    cross join private.capture_config cfg
    cross join lateral private.area_cells(
      private.capture_area(l.g, private.line_loops(l.g, cfg.loop_close_distance_m, cfg.min_loop_area_m2),
                           cfg.corridor_half_width_m, cfg.loop_close_distance_m / 2)
    ) c
   where cfg.activity_type = 'walk';

-- Pieces the map draws for a scenario's cells: the cells smoothed like private.closed_shape (closing by the territory
-- smoothing radius, in EPSG:6933 metres), which joins cells meeting at a corner or a one-cell gap.
create function pg_temp.pieces(p_scn text)
returns integer
language sql
as $$
  select extensions.st_numgeometries(extensions.st_multi(
           extensions.st_buffer(extensions.st_buffer(extensions.st_union(
             extensions.st_makeenvelope(cx * 10, cy * 10, cx * 10 + 10, cy * 10 + 10, 6933)), tc.smooth_radius_m),
             -tc.smooth_radius_m)))
    from claimed, private.territory_config tc
   where scn = p_scn
   group by tc.smooth_radius_m;
$$;

create function pg_temp.ha(p_scn text)
returns numeric
language sql
as $$
  select count(*) * private.grid_cell_size_m() ^ 2 / 10000 from claimed where scn = p_scn;
$$;

-- 20 m claimed ≈ 2.07 ha per km on these tracks; 11 m about 1.1.
select ok(pg_temp.ha('walk') between 1.0 and 1.25, 'a 1 km walk claims about 1.1 ha (was about 2)');
select ok(pg_temp.ha('run') between 1.0 and 1.25, 'a 1 km run along a road claims about 1.1 ha');
select ok(pg_temp.ha('row') between 1.0 and 1.25, 'a 1 km walk along a grid row claims about 1.1 ha');
select is(pg_temp.pieces('walk'), 1, 'the walk is drawn as one strip');
select is(pg_temp.pieces('row'), 1, 'a walk along a grid row is drawn as one strip (it never falls between centres)');
select is(pg_temp.pieces('run'), 1, 'the diagonal run is drawn as one strip (its cells meet at corners)');

-- The loop (≈ 6.2 ha enclosed) barely changes; only its tail narrows. The tail still meets the loop.
select ok(pg_temp.ha('loop_tail') between 6.3 and 6.7, 'a loop with a 200 m tail claims the loop + an 11 m tail');
select is(pg_temp.pieces('loop_tail'), 1, 'the tail meets the loop');

-- Planned routes use the same width: a straight 500 m route projects ≈ 500 × 11 m.
insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'alice@example.test');
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';
select ok(
  (select p.covered_m2 from public.project_route_capture(
     '[[74.3, 31.5], [74.30527, 31.5]]'::jsonb, 'walk'::public.activity_type) p) between 5000 and 6200,
  'a straight 500 m planned route projects about 0.55 ha'
);
reset role;

select * from finish();
rollback;
