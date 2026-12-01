"""Seed a fake city of territory into the LOCAL Supabase stack (never a remote database).

Creates --players fake players (auth users with emails @seed.qabza.invalid, display names "Seed player N") around a
centre in Lahore, gives each a few random walks (corridors) and closed loops as cells (later shapes overwrite earlier
ones, like contests), then rebuilds the territory tiles and prints counts and timings. Optionally gives some shapes to
an existing local account (--me EMAIL), so "my territory" shows on the emulator. Nothing here is a real trail.

It only talks to the local DB container (docker exec supabase_db_<project_id> psql), so it can't reach the cloud.

Usage (from the repo root, local stack running):
  python scripts/seed_territories.py                       # 200 players within 8 km of central Lahore
  python scripts/seed_territories.py --players 50 --radius-km 3 --me you@example.com
  python scripts/seed_territories.py --clear               # remove seeded players and --me shapes (and territory)
"""

from __future__ import annotations

import argparse
import math
import random
import subprocess
import sys

EARTH_RADIUS_M = 6_371_008.8
CENTRE = (31.5204, 74.3587)  # central Lahore (lat, lng)
SEED_DOMAIN = "seed.qabza.invalid"
CONTAINER = "supabase_db_qabza"
SEED_EPOCH_S = 1764500000  # seeded claims are at this time + shape order (also how --clear finds --me shapes)


def offset(north_m: float, east_m: float) -> tuple[float, float]:
    """(lng, lat) of a point north_m / east_m from CENTRE (small-distance approximation)."""
    lat0, lng0 = CENTRE
    lat = lat0 + math.degrees(north_m / EARTH_RADIUS_M)
    lng = lng0 + math.degrees(east_m / (EARTH_RADIUS_M * math.cos(math.radians(lat0))))
    return lng, lat


def wkt_points(pts: list[tuple[float, float]]) -> str:
    return ", ".join(f"{lng:.7f} {lat:.7f}" for lng, lat in (offset(n, e) for n, e in pts))


def random_walk(rng: random.Random, start: tuple[float, float]) -> str:
    """A street-like walk: straight legs of 100-400 m with turns of up to 90 degrees."""
    n, e = start
    heading = rng.uniform(0, 2 * math.pi)
    pts = [(n, e)]
    for _ in range(rng.randint(3, 12)):
        heading += rng.uniform(-math.pi / 2, math.pi / 2)
        leg = rng.uniform(100, 400)
        n, e = n + leg * math.cos(heading), e + leg * math.sin(heading)
        pts.append((n, e))
    return f"LINESTRING({wkt_points(pts)})"


def random_loop(rng: random.Random, centre: tuple[float, float]) -> str:
    """A closed, wobbly loop of radius 60-500 m."""
    radius = rng.uniform(60, 500)
    k = rng.randint(6, 14)
    pts = []
    for i in range(k):
        a = 2 * math.pi * i / k
        r = radius * rng.uniform(0.6, 1.2)
        pts.append((centre[0] + r * math.cos(a), centre[1] + r * math.sin(a)))
    pts.append(pts[0])
    return f"POLYGON(({wkt_points(pts)}))"


def build_seed_sql(players: int, radius_m: float, seed: int, me: str | None) -> str:
    rng = random.Random(seed)
    shapes: list[str] = []
    for p in range(players):
        home = (rng.uniform(-radius_m, radius_m), rng.uniform(-radius_m, radius_m))
        for s in range(rng.randint(2, 6)):
            near = (home[0] + rng.uniform(-1500, 1500), home[1] + rng.uniform(-1500, 1500))
            kind = "walk" if rng.random() < 0.6 else "loop"
            wkt = random_walk(rng, near) if kind == "walk" else random_loop(rng, near)
            owner = "me" if me and rng.random() < 0.1 else str(p + 1)
            # Later shapes win where they overlap (captured_at order), like the contest rules.
            shapes.append(f"('{owner}', '{kind}', {len(shapes)}, 'SRID=4326;{wkt}')")

    shape_rows = ",\n".join(shapes)
    me_sql = (
        "insert into seed_owner select 'me', id from auth.users where email = :'me_email';\n"
        "do $$ begin if not exists (select 1 from seed_owner where k = 'me') then\n"
        "  raise exception 'no local account with that email'; end if; end $$;\n"
        if me
        else ""
    )
    return f"""
\\set ON_ERROR_STOP on
begin;
create temporary table seed_owner (k text primary key, id uuid);
insert into auth.users (id, email)
select gen_random_uuid(), 'seed-{seed}-' || n || '@{SEED_DOMAIN}' from generate_series(1, {players}) n
on conflict do nothing;
insert into seed_owner
select split_part(split_part(u.email, '@', 1), '-', 3), u.id
  from auth.users u where u.email like 'seed-{seed}-%@{SEED_DOMAIN}';
update public.profiles p set display_name = 'Seed player ' || o.k from seed_owner o where p.id = o.id;
{me_sql}
create temporary table seed_shape (k text, kind text, ord integer, g extensions.geometry);
insert into seed_shape values
{shape_rows};

\\timing on
insert into public.cells as c (cx, cy, owner_id, activity_id, captured_at)
select distinct on (ac.cx, ac.cy) ac.cx, ac.cy, o.id, null, to_timestamp({SEED_EPOCH_S} + s.ord)
  from seed_shape s
  join seed_owner o on o.k = s.k
  cross join lateral private.area_cells(
    case when s.kind = 'walk'
         then extensions.st_buffer(s.g::extensions.geography, 10)::extensions.geometry
         else s.g end) ac
 order by ac.cx, ac.cy, s.ord desc
on conflict (cx, cy) do update set owner_id = excluded.owner_id, activity_id = null, captured_at = excluded.captured_at
  where c.captured_at < excluded.captured_at;
select private.rebuild_all_territories() as territory_rows;
\\timing off
commit;
select count(*) as seeded_players from auth.users where email like '%@{SEED_DOMAIN}';
select count(*) as cells, count(distinct owner_id) as owners from public.cells;
"""


CLEAR_SQL = f"""
\\set ON_ERROR_STOP on
begin;
delete from auth.users where email like '%@{SEED_DOMAIN}';
-- Shapes seeded for --me: no activity, and the seed's fixed claim times.
delete from public.cells
 where activity_id is null
   and captured_at between to_timestamp({SEED_EPOCH_S}) and to_timestamp({SEED_EPOCH_S} + 1000000);
select private.rebuild_all_territories() as territory_rows;
commit;
"""


def run_psql(sql: str, me: str | None) -> int:
    cmd = ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-q", "-X"]
    if me:
        cmd += ["-v", f"me_email={me}"]
    proc = subprocess.run(cmd, input=sql, text=True, capture_output=True)
    out = "\n".join(line for line in proc.stdout.splitlines() if line.strip())
    print(out)
    if proc.returncode != 0:
        print(proc.stderr.strip(), file=sys.stderr)
    return proc.returncode


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--players", type=int, default=200)
    ap.add_argument("--radius-km", type=float, default=8.0, help="players' homes within this square of the centre")
    ap.add_argument("--seed", type=int, default=1, help="random seed (same seed = same city)")
    ap.add_argument("--me", metavar="EMAIL", help="give ~10%% of the shapes to this existing local account")
    ap.add_argument("--clear", action="store_true", help="delete every seeded player instead")
    args = ap.parse_args()

    check = subprocess.run(["docker", "ps", "-q", "--filter", f"name=^{CONTAINER}$"], capture_output=True, text=True)
    if check.returncode != 0 or not check.stdout.strip():
        print(f"local DB container {CONTAINER} is not running (npm run db:start)", file=sys.stderr)
        return 1
    if args.clear:
        return run_psql(CLEAR_SQL, None)
    if args.players < 1:
        print("--players must be at least 1", file=sys.stderr)
        return 1
    return run_psql(build_seed_sql(args.players, args.radius_km * 1000, args.seed, args.me), args.me)


if __name__ == "__main__":
    sys.exit(main())
