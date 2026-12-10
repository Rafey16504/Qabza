import { describe, expect, it } from 'vitest';

import { createRouteGuide, type Announcement, type GuideFix } from './routeGuide';
import { route, walk, type Xy } from './testRoutes';

/** Every fix's announcements with how far along the walk it came. */
function run(corners: Xy[], fixes: GuideFix[], type: 'walk' | 'cycle' = 'walk') {
  const guide = createRouteGuide(route(...corners), type);
  const said: { index: number; announcement: Announcement }[] = [];
  fixes.forEach((fix, index) => {
    for (const announcement of guide.add(fix)) said.push({ index, announcement });
  });
  return said;
}

const lRoute: Xy[] = [
  [0, 0],
  [0, 300],
  [300, 300],
];

describe('route guide: turns', () => {
  it('joins, calls the turn early and at it, then arrives', () => {
    const said = run(lRoute, walk(lRoute));
    expect(said.map((s) => s.announcement.kind)).toEqual([
      'joined',
      'turnSoon',
      'turnNow',
      'arrived',
    ]);
    const [joined, soon, now, arrived] = said.map((s) => s.announcement);
    expect(joined).toEqual({
      kind: 'joined',
      next: { kind: 'turn', turn: 'turnRight', distanceM: expect.closeTo(300, 3) as number },
    });
    // Fixes every 5 m: the first one within 80 m of the turn.
    expect(soon).toMatchObject({ kind: 'turnSoon', turn: 'turnRight' });
    const soonM = soon?.kind === 'turnSoon' ? soon.distanceM : 0;
    expect(soonM).toBeGreaterThan(74);
    expect(soonM).toBeLessThanOrEqual(80);
    // 300 m to the end is more than twice the early distance: "…, then continue for 300 metres".
    expect(now).toMatchObject({ kind: 'turnNow', turn: 'turnRight', then: null });
    expect(now?.kind === 'turnNow' && now.continueM).toBeCloseTo(300, 0);
    expect(arrived).toEqual({ kind: 'arrived', loop: false });
  });

  it('calls "now" within 15 m on foot, before reaching the corner', () => {
    const fixes = walk(lRoute);
    const said = run(lRoute, fixes);
    const now = said.find((s) => s.announcement.kind === 'turnNow');
    // Fix i is at 5·i m along the first leg: 285 m (15 m before), or 290 m with rounding.
    expect(now?.index).toBeGreaterThanOrEqual(57);
    expect(now?.index).toBeLessThanOrEqual(58);
  });

  it('calls earlier on a ride', () => {
    const said = run(lRoute, walk(lRoute, { stepM: 10 }), 'cycle');
    const soon = said.find((s) => s.announcement.kind === 'turnSoon')?.announcement;
    const distanceM = soon?.kind === 'turnSoon' ? soon.distanceM : 0;
    // Fixes every 10 m: the first within 150 m of the turn.
    expect(distanceM).toBeGreaterThan(139);
    expect(distanceM).toBeLessThanOrEqual(150);
  });

  it("joins two turns close together into one call, and skips the second one's early call", () => {
    const zig: Xy[] = [
      [0, 0],
      [0, 200],
      [30, 200],
      [30, 400],
    ];
    const said = run(zig, walk(zig)).map((s) => s.announcement);
    expect(said.map((a) => a.kind)).toEqual([
      'joined',
      'turnSoon',
      'turnNow',
      'turnNow',
      'arrived',
    ]);
    expect(said[2]).toMatchObject({ kind: 'turnNow', turn: 'turnRight', then: 'turnLeft' });
    expect(said[3]).toMatchObject({ kind: 'turnNow', turn: 'turnLeft', then: null });
  });

  it('gives a short leg one call instead of two', () => {
    const legs: Xy[] = [
      [0, 0],
      [0, 200],
      [50, 200],
      [50, 400],
    ];
    const kinds = run(legs, walk(legs)).map((s) => s.announcement.kind);
    // The second turn is 50 m on, closer than the 80 m early call: only its "now" call.
    expect(kinds).toEqual(['joined', 'turnSoon', 'turnNow', 'turnNow', 'arrived']);
  });

  it('says the start of the route when joining close to a turn', () => {
    const start: Xy[] = [
      [0, 250],
      [0, 300],
      [300, 300],
    ];
    const said = run(lRoute, walk(start)).map((s) => s.announcement);
    expect(said[0]).toMatchObject({ kind: 'joined', next: { kind: 'turn', turn: 'turnRight' } });
    // The joining call named the turn, so no separate early call.
    expect(said.map((a) => a.kind)).toEqual(['joined', 'turnNow', 'arrived']);
  });
});

describe('route guide: loops and out-and-backs', () => {
  const square: Xy[] = [
    [0, 0],
    [0, 200],
    [200, 200],
    [200, 0],
    [0, 0],
  ];

  it('announces the loop closing and the loop closed, never the finish at the start', () => {
    const said = run(square, walk(square)).map((s) => s.announcement);
    expect(said[0]).toMatchObject({
      kind: 'joined',
      next: { kind: 'turn', distanceM: expect.closeTo(200, 3) as number },
    });
    expect(said.filter((a) => a.kind === 'turnNow')).toHaveLength(3);
    const [closing, arrived] = said.slice(-2);
    expect(closing?.kind).toBe('finishSoon');
    const closingM = closing?.kind === 'finishSoon' ? closing.distanceM : 0;
    expect(closingM).toBeGreaterThan(74);
    expect(closingM).toBeLessThanOrEqual(80);
    expect(arrived).toEqual({ kind: 'arrived', loop: true });
  });

  it('follows an out-and-back past its turnaround to the end', () => {
    const outBack: Xy[] = [
      [0, 0],
      [0, 400],
      [0, 0],
    ];
    const said = run(outBack, walk(outBack)).map((s) => s.announcement);
    expect(said.map((a) => a.kind)).toEqual([
      'joined',
      'turnSoon',
      'turnNow',
      'finishSoon',
      'arrived',
    ]);
    expect(said[2]).toMatchObject({ kind: 'turnNow', turn: 'uTurn' });
  });

  it('says nothing more after arriving', () => {
    const fixes = [
      ...walk(lRoute),
      ...walk(
        [
          [300, 300],
          [300, 0],
        ],
        { startMs: 10_000_000 },
      ),
    ];
    expect(run(lRoute, fixes).at(-1)?.announcement.kind).toBe('arrived');
  });
});

describe('route guide: off route', () => {
  // On the route for 100 m, then 60 m off to the side, standing there, then back.
  const onRoute = walk([
    [0, 0],
    [0, 100],
  ]);
  const t0 = onRoute.at(-1)?.tsMs ?? 0;
  const off = (fromMs: number, untilMs: number, everyMs = 2000): GuideFix[] =>
    walk([[60, 100]], { startMs: fromMs }).flatMap((fix) => {
      const fixes: GuideFix[] = [];
      for (let ts = fromMs; ts <= untilMs; ts += everyMs) fixes.push({ ...fix, tsMs: ts });
      return fixes;
    });

  it('waits 10 s off the route before saying so', () => {
    const said = run(lRoute, [...onRoute, ...off(t0 + 2000, t0 + 10_000)]);
    expect(said.map((s) => s.announcement.kind)).toEqual(['joined']);
    const later = run(lRoute, [...onRoute, ...off(t0 + 2000, t0 + 12_000)]);
    expect(later.map((s) => s.announcement.kind)).toEqual(['joined', 'offRoute']);
  });

  it('repeats it at most every 2 minutes, then says back on route with what comes next', () => {
    const back = walk(
      [
        [0, 105],
        [0, 120],
      ],
      { startMs: t0 + 400_000 },
    );
    const said = run(lRoute, [...onRoute, ...off(t0 + 2000, t0 + 300_000), ...back]).map(
      (s) => s.announcement,
    );
    // Off at +12 s, again at +132 s and +252 s.
    expect(said.map((a) => a.kind)).toEqual([
      'joined',
      'offRoute',
      'offRoute',
      'offRoute',
      'backOnRoute',
    ]);
    expect(said[4]).toMatchObject({
      kind: 'backOnRoute',
      next: { kind: 'turn', turn: 'turnRight' },
    });
  });

  it('ignores inaccurate fixes', () => {
    const blurry = off(t0 + 2000, t0 + 60_000).map((fix) => ({ ...fix, accuracyM: 50 }));
    expect(run(lRoute, [...onRoute, ...blurry]).map((s) => s.announcement.kind)).toEqual([
      'joined',
    ]);
  });

  it('restarts the timer after a pause', () => {
    // One fix off the route, a 1-minute pause, then another: not 10 s of being off.
    const fixes = [...onRoute, ...off(t0 + 2000, t0 + 2000), ...off(t0 + 62_000, t0 + 66_000)];
    expect(run(lRoute, fixes).map((s) => s.announcement.kind)).toEqual(['joined']);
  });

  it('never says off route before the player has reached the route', () => {
    const approach = walk([
      [-200, 0],
      [-30, 0],
    ]);
    expect(run(lRoute, approach)).toEqual([]);
    const reach = walk([
      [-200, 0],
      [0, 0],
      [0, 20],
    ]);
    expect(run(lRoute, reach).map((s) => s.announcement.kind)).toEqual(['joined']);
  });

  it('speaks nothing for an empty route', () => {
    const guide = createRouteGuide([], 'walk');
    expect(guide.add({ tsMs: 0, lat: 31.5, lng: 74.3, accuracyM: 5 })).toEqual([]);
  });
});
