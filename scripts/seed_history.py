"""Stress-test data for the Profile tab (history + stats) in the LOCAL Supabase stack (never a remote database).

Gives an existing local account worst-case history: many activities (default 1,284, so the list pages), every capture
status (done / pending / failed / rejected), a 24-hour ride with a huge distance, one activity with a 1 m trail, and
optionally a 40-character display name and a big block of held cells (area held in km²). Activities are inserted with
triggers off, so the capture worker never sees them; their trails are synthetic lines in Lahore.

It only talks to the local DB container (docker exec supabase_db_<project_id> psql), so it can't reach the cloud.

Usage (from the repo root, local stack running):
  python scripts/seed_history.py --email you@example.com                     # 1,284 activities
  python scripts/seed_history.py --email you@example.com --long-name --cells 150000 --count 75
  python scripts/seed_history.py --email you@example.com --clear [--name Tester]   # remove seeded rows (and rename)
"""

from __future__ import annotations

import argparse
import subprocess
import sys

CONTAINER = "supabase_db_qabza"
# Seeded activities' client_id starts with this, and seeded cells have this captured_at: --clear finds them by it.
SEED_PREFIX = "5eed0000"
SEED_CELL_TIME = "2000-01-01 00:00:00+00"
LONG_NAME = "Aleksandra Wiśniewska-Kowalczyk Montgome"  # 40 characters, the profiles limit


def sql_literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def seed_sql(email: str, count: int, cells: int, long_name: bool) -> str:
    user = f"(select id from auth.users where email = {sql_literal(email)})"
    rename = f"update public.profiles set display_name = {sql_literal(LONG_NAME)} where id = {user};" if long_name else ""
    return f"""
set session_replication_role = replica;  -- no capture triggers: these never reach the worker
do $$ begin
  if {user} is null then raise exception 'no local user with that email'; end if;
end $$;
{rename}
with params as (
  select {user} as owner, g as n,
         now() - make_interval(hours => g * 7) as started,
         -- every 97th is a 24 h ride (huge distance), every 13th is a 1 m trail, the rest 1-15 km
         case when g % 97 = 1 then 'cycle' when g % 3 = 0 then 'run' when g % 3 = 1 then 'walk' else 'cycle' end
           ::public.activity_type as type,
         case when g = 1 then 'pending' when g = 2 then 'failed' when g = 3 then 'rejected' when g = 4 then 'processing'
              else 'done' end::public.activity_status as status,
         case when g % 97 = 1 then 86_400 when g % 13 = 0 then 2 else 600 + (g * 37) % 5000 end as secs,
         case when g % 97 = 1 then 0.05 when g % 13 = 0 then 0.00001 else 0.002 + (g % 7) * 0.002 end as span_deg
    from generate_series(1, {count}) g
), rows as (
  insert into public.activities
    (owner_id, client_id, type, status, started_at, ended_at, trail, route, accuracies_m, point_count, distance_m,
     moving_s)
  select p.owner,
         ('{SEED_PREFIX}-0000-4000-8000-' || lpad(p.n::text, 12, '0'))::uuid,
         p.type, p.status, p.started, p.started + make_interval(secs => p.secs),
         l.line, extensions.st_force2d(l.line::extensions.geometry)::extensions.geography,  -- the prepare_activity trigger (off here) would set route and moving_s
         array[5, 5]::real[], 2,
         case when p.n % 97 = 1 then 987_654.3 when p.n % 13 = 0 then 1 else 1000 + (p.n * 131) % 14000 end,
         p.secs
    from params p
    cross join lateral (select extensions.st_multi(extensions.st_setsrid(extensions.st_makeline(
           extensions.st_makepointm(74.30 + (p.n % 50) * 0.001, 31.50 + (p.n % 40) * 0.001,
                                    extract(epoch from p.started) * 1000),
           extensions.st_makepointm(74.30 + (p.n % 50) * 0.001 + p.span_deg, 31.50 + (p.n % 40) * 0.001,
                                    extract(epoch from p.started) * 1000 + p.secs * 1000)), 4326))::extensions.geography
         as line) l
  returning id, owner_id, status, distance_m
)
insert into public.capture_results (activity_id, owner_id, status, covered_m2, new_m2, taken_m2, too_late_m2, loop_area_m2)
select r.id, r.owner_id, r.status, r.distance_m * 20, r.distance_m * 12, r.distance_m * 3,
       case when r.distance_m > 10_000 then 4_200 else 0 end, case when r.distance_m > 500_000 then 123_456_700 else 0 end
  from rows r where r.status = 'done';
insert into public.cells (cx, cy, owner_id, captured_at)
select 900000 + g % 1000, 900000 + g / 1000, {user}, '{SEED_CELL_TIME}'
  from generate_series(0, {cells} - 1) g
on conflict do nothing;
set session_replication_role = origin;
select 'seeded ' || (select count(*) from public.activities where owner_id = {user} and client_id::text like '{SEED_PREFIX}%')
       || ' activities, ' || (select count(*) from public.cells where owner_id = {user}) || ' cells held';
"""


def clear_sql(email: str, name: str | None) -> str:
    user = f"(select id from auth.users where email = {sql_literal(email)})"
    rename = f"update public.profiles set display_name = {sql_literal(name)} where id = {user};" if name else ""
    return f"""
delete from public.activities where owner_id = {user} and client_id::text like '{SEED_PREFIX}%';
delete from public.cells where owner_id = {user} and captured_at = '{SEED_CELL_TIME}';
{rename}
select 'cleared seeded history';
"""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--email", required=True, help="an existing LOCAL account")
    parser.add_argument("--count", type=int, default=1284, help="activities to add (default 1284)")
    parser.add_argument("--cells", type=int, default=0, help="held cells to add, 100 m² each (default 0)")
    parser.add_argument("--long-name", action="store_true", help="set a 40-character display name")
    parser.add_argument("--clear", action="store_true", help="remove what this script seeded")
    parser.add_argument("--name", help="with --clear: display name to restore")
    args = parser.parse_args()
    if not 1 <= args.count <= 100_000 or not 0 <= args.cells <= 2_000_000:
        print("count must be 1-100000 and cells 0-2000000", file=sys.stderr)
        return 2

    check = subprocess.run(["docker", "ps", "-q", "--filter", f"name=^{CONTAINER}$"], capture_output=True, text=True)
    if not check.stdout.strip():
        print(f"{CONTAINER} isn't running: npm run db:start first", file=sys.stderr)
        return 1
    sql = clear_sql(args.email, args.name) if args.clear else seed_sql(args.email, args.count, args.cells, args.long_name)
    cmd = ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-q", "-X", "-t",
           "-v", "ON_ERROR_STOP=1", "-1"]
    result = subprocess.run(cmd, input=sql, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        print(result.stderr.strip().splitlines()[-1] if result.stderr.strip() else "psql failed", file=sys.stderr)
        return result.returncode
    print(result.stdout.strip().splitlines()[-1].strip() if result.stdout.strip() else "done")
    return 0


if __name__ == "__main__":
    sys.exit(main())
