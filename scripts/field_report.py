"""Field-test report: recording quality and capture results for a player's recent activities (LOCAL stack only).

Answers the step-17 questions without printing a single coordinate: how often the phone delivered fixes (gaps), how
accurate they were against the capture cutoff, how fast the player moved against the anti-cheat vehicle thresholds,
what the server flagged, and what capture claimed. Reads the raw `trail` (M = fix time), so run it within 30 days.

Usage (from the repo root, local stack running):
  python scripts/field_report.py --email you@example.com            # last 3 activities
  python scripts/field_report.py --email you@example.com --last 10
"""

from __future__ import annotations

import argparse
import subprocess
import sys

CONTAINER = "supabase_db_qabza"

COLUMNS = [
    ("type", "type"), ("started", "start (PKT)"), ("status", "status"), ("flags", "flags"),
    ("dur_min", "duration min"), ("moving_min", "moving min"), ("dist_km", "distance km"),
    ("points", "fixes"), ("segments", "segments"), ("fix_rate", "fixes per s"),
    ("gaps_5s", "gaps > 5 s"), ("gaps_15s", "gaps > 15 s"), ("max_gap_s", "longest gap s"),
    ("gap_share", "time in gaps > 5 s %"),
    ("acc_p50", "accuracy p50 m"), ("acc_p90", "accuracy p90 m"), ("acc_max", "accuracy max m"),
    ("over_cutoff", "fixes over cutoff %"),
    ("speed_p95", "30 s speed p95 m/s"), ("speed_max", "30 s speed max m/s"), ("vehicle_mps", "60 s vehicle limit m/s"),
    ("step_max", "fastest 1-fix step m/s"),
    ("covered", "covered m2"), ("new", "new m2"), ("taken", "taken m2"), ("loop", "loop m2"),
]


def sql_literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def report_sql(email: str, last: int) -> str:
    return f"""
with a as (
  select * from public.activities
  where owner_id = (select id from auth.users where email = {sql_literal(email)}) and trail is not null
  order by started_at desc limit {last}
), pts as (
  select a.id, (d).path[1] as seg, (d).path[2] as i, st_m((d).geom) as t_ms, (d).geom as g
  from a, st_dumppoints(a.trail::geometry) d
), num as (
  select pts.*, row_number() over (partition by id order by seg, i) as n from pts
), steps as (
  select num.id, num.seg, num.t_ms, a.accuracies_m[num.n] as acc,
         (num.t_ms - lag(num.t_ms) over w) / 1000.0 as dt,
         st_distance(num.g::geography, (lag(num.g) over w)::geography) as dd
  from num join a using (id)
  window w as (partition by num.id, num.seg order by num.i)
), rolling as (
  select steps.*,
         sum(dd) over r as dist30,
         (t_ms - min(t_ms) over r) / 1000.0 as span30
  from steps
  window r as (partition by id, seg order by t_ms range between 30000 preceding and current row)
), per as (
  select id,
    count(*) as points, count(distinct seg) as segments,
    count(*) filter (where dt > 5) as gaps_5s, count(*) filter (where dt > 15) as gaps_15s,
    coalesce(max(dt), 0) as max_gap_s, coalesce(sum(dt) filter (where dt > 5), 0) as gap_s, coalesce(sum(dt), 0) as span_s,
    percentile_cont(0.5) within group (order by acc) as acc_p50,
    percentile_cont(0.9) within group (order by acc) as acc_p90, max(acc) as acc_max,
    percentile_cont(0.95) within group (order by dist30 / span30) filter (where span30 >= 25) as speed_p95,
    max(dist30 / span30) filter (where span30 >= 25) as speed_max,
    max(dd / dt) filter (where dt > 0) as step_max
  from rolling group by id
)
select concat_ws('|',
  a.type, to_char(a.started_at at time zone 'Asia/Karachi', 'MM-DD HH24:MI'), a.status,
  coalesce(nullif(array_to_string(a.flags, ','), ''), '-'),
  round(extract(epoch from a.ended_at - a.started_at)::numeric / 60, 1), round(coalesce(a.moving_s, 0)::numeric / 60, 1),
  round(a.distance_m::numeric / 1000, 2), per.points, per.segments,
  round((per.points / nullif(per.span_s, 0))::numeric, 2),
  per.gaps_5s, per.gaps_15s, round(per.max_gap_s::numeric, 1),
  round((100 * per.gap_s / nullif(per.span_s, 0))::numeric, 1),
  round(per.acc_p50::numeric, 1), round(per.acc_p90::numeric, 1), round(per.acc_max::numeric, 1),
  round((100.0 * (select count(*) from unnest(a.accuracies_m) x where x is null or x > c.accuracy_cutoff_m)
         / a.point_count)::numeric, 1),
  round(per.speed_p95::numeric, 2), round(per.speed_max::numeric, 2),
  case when a.motion_on_foot then c.vehicle_speed_on_foot_mps || ' (on foot)' else c.vehicle_speed_mps::text end,
  round(per.step_max::numeric, 1),
  round(coalesce(r.covered_m2, 0)::numeric), round(coalesce(r.new_m2, 0)::numeric),
  round(coalesce(r.taken_m2, 0)::numeric), round(coalesce(r.loop_area_m2, 0)::numeric))
from a join per using (id)
join private.capture_config c on c.activity_type = a.type
left join public.capture_results r on r.activity_id = a.id
order by a.started_at;
"""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--email", required=True, help="the LOCAL account that recorded the activities")
    parser.add_argument("--last", type=int, default=3, help="how many recent activities (default 3)")
    args = parser.parse_args()
    if not 1 <= args.last <= 50:
        print("--last must be 1-50", file=sys.stderr)
        return 2

    check = subprocess.run(["docker", "ps", "-q", "--filter", f"name=^{CONTAINER}$"], capture_output=True, text=True)
    if not check.stdout.strip():
        print(f"{CONTAINER} isn't running: npm run db:start first", file=sys.stderr)
        return 1
    cmd = ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-q", "-X", "-t", "-A",
           "-v", "ON_ERROR_STOP=1"]
    result = subprocess.run(cmd, input=report_sql(args.email, args.last), capture_output=True, text=True,
                            encoding="utf-8")
    if result.returncode != 0:
        print(result.stderr.strip().splitlines()[-1] if result.stderr.strip() else "psql failed", file=sys.stderr)
        return result.returncode
    rows = [line.split("|") for line in result.stdout.splitlines() if line.strip()]
    if not rows:
        print("no activities with a raw trail for that account")
        return 1

    # One column per activity, one row per metric: reads well in a terminal for a handful of activities.
    width = max(len(label) for _, label in COLUMNS)
    for index, (_, label) in enumerate(COLUMNS):
        print(f"{label:<{width}}  " + "  ".join(f"{row[index]:>14}" for row in rows))
    return 0


if __name__ == "__main__":
    sys.exit(main())
