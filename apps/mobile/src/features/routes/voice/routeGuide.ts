import type { ActivityType } from '@qabza/shared';

import type { LatLng } from '@/features/map/types';

import { voiceConfig } from '../routesConfig';

import { buildRoutePath, matchOnPath, type RoutePath } from './routePath';
import { findTurns, type Turn, type TurnKind } from './routeTurns';

// What to say while following a route, fix by fix (no clock, no speech: routeVoice.ts speaks it). Directions are a
// hint along the player's own line: nothing here ever tells them how to get back to it.

export type GuideNext =
  | { kind: 'turn'; turn: TurnKind; distanceM: number }
  | { kind: 'finish'; loop: boolean; distanceM: number };

export type Announcement =
  /** First time on the route this activity. */
  | { kind: 'joined'; next: GuideNext }
  | { kind: 'backOnRoute'; next: GuideNext }
  | { kind: 'turnSoon'; turn: TurnKind; distanceM: number }
  | { kind: 'turnNow'; turn: TurnKind; then: TurnKind | null; continueM: number | null }
  | { kind: 'offRoute' }
  /** A loop route's finish coming up. */
  | { kind: 'finishSoon'; distanceM: number }
  | { kind: 'arrived'; loop: boolean };

export interface GuideFix {
  tsMs: number;
  lat: number;
  lng: number;
  accuracyM: number | null;
}

export interface RouteGuide {
  /** Feeds one fix; returns what to say for it (usually nothing). */
  add: (fix: GuideFix) => Announcement[];
}

export function createRouteGuide(
  lines: readonly (readonly LatLng[])[],
  type: ActivityType,
): RouteGuide {
  const path = buildRoutePath(lines, voiceConfig.loopCloseM);
  if (!path) return { add: () => [] };
  return new Guide(path, findTurns(path), voiceConfig.earlyM[type], voiceConfig.nowM[type]);
}

class Guide implements RouteGuide {
  private state: 'waiting' | 'on' | 'off' | 'done' = 'waiting';
  private progressM = 0;
  /** The next turn not yet called "now". */
  private turnIndex = 0;
  private soonSaidIndex = -1;
  private finishSoonSaid = false;
  private offSinceMs: number | null = null;
  private offSaidAtMs = 0;
  private lastFixMs: number | null = null;

  constructor(
    private readonly path: RoutePath,
    private readonly turns: readonly Turn[],
    private readonly earlyM: number,
    private readonly nowM: number,
  ) {}

  add(fix: GuideFix): Announcement[] {
    if (this.state === 'done') return [];
    if (fix.accuracyM !== null && fix.accuracyM > voiceConfig.maxAccuracyM) return [];
    if (this.lastFixMs !== null && fix.tsMs - this.lastFixMs > voiceConfig.gapResetMs) {
      this.offSinceMs = null;
    }
    this.lastFixMs = fix.tsMs;
    const point = this.path.toLocal(fix.lat, fix.lng);
    const { onRouteM, offRouteM, searchBackM, searchAheadM, matchSlackM } = voiceConfig;
    const total = this.path.totalM;

    if (this.state !== 'on') {
      // Joining (or rejoining) anywhere ahead, else anywhere at all (a player who doubled back).
      const ahead = matchOnPath(
        this.path,
        point,
        Math.max(0, this.progressM - searchBackM),
        total,
        matchSlackM,
      );
      const match =
        ahead && ahead.distanceM <= onRouteM
          ? ahead
          : matchOnPath(this.path, point, 0, total, matchSlackM);
      if (!match || match.distanceM > onRouteM) {
        if (this.state === 'off' && fix.tsMs - this.offSaidAtMs >= voiceConfig.offRouteRepeatMs) {
          this.offSaidAtMs = fix.tsMs;
          return [{ kind: 'offRoute' }];
        }
        return [];
      }
      const kind = this.state === 'waiting' ? 'joined' : 'backOnRoute';
      this.state = 'on';
      this.offSinceMs = null;
      this.progressM = match.alongM;
      this.skipPassedTurns();
      const said: Announcement[] = [{ kind, next: this.next() }];
      return [...said, ...this.step()];
    }

    const match = matchOnPath(
      this.path,
      point,
      Math.max(0, this.progressM - searchBackM),
      Math.min(total, this.progressM + searchAheadM),
      matchSlackM,
    );
    if (!match || match.distanceM > offRouteM) {
      this.offSinceMs ??= fix.tsMs;
      if (fix.tsMs - this.offSinceMs < voiceConfig.offRouteAfterMs) return [];
      this.state = 'off';
      this.offSaidAtMs = fix.tsMs;
      return [{ kind: 'offRoute' }];
    }
    this.offSinceMs = null;
    this.progressM = Math.max(this.progressM, match.alongM);
    return this.step();
  }

  /** Turns already behind the player are dropped without a word. */
  private skipPassedTurns() {
    for (
      let turn = this.turnAt(this.turnIndex);
      turn && turn.alongM - this.progressM < -this.nowM;
      turn = this.turnAt(this.turnIndex)
    ) {
      this.turnIndex++;
    }
  }

  private turnAt(index: number): Turn | undefined {
    return this.turns[index];
  }

  /** What's coming (a joining or rejoining call says it), marking its early call as made when it is that close. */
  private next(): GuideNext {
    const turn = this.turnAt(this.turnIndex);
    if (turn) {
      const distanceM = Math.max(0, turn.alongM - this.progressM);
      if (distanceM <= this.earlyM) this.soonSaidIndex = this.turnIndex;
      return { kind: 'turn', turn: turn.kind, distanceM };
    }
    const distanceM = Math.max(0, this.path.totalM - this.progressM);
    if (distanceM <= this.earlyM) this.finishSoonSaid = true;
    return { kind: 'finish', loop: this.path.closed, distanceM };
  }

  private step(): Announcement[] {
    this.skipPassedTurns();
    const turn = this.turnAt(this.turnIndex);
    if (turn) {
      const distanceM = turn.alongM - this.progressM;
      if (distanceM <= this.nowM) return [this.callTurnNow(turn)];
      if (
        distanceM <= this.earlyM &&
        this.soonSaidIndex !== this.turnIndex &&
        distanceM > this.nowM + voiceConfig.minCallGapM
      ) {
        this.soonSaidIndex = this.turnIndex;
        return [{ kind: 'turnSoon', turn: turn.kind, distanceM }];
      }
      return [];
    }
    const remainingM = this.path.totalM - this.progressM;
    if (remainingM <= voiceConfig.arriveM && this.progressM >= this.path.totalM / 2) {
      this.state = 'done';
      return [{ kind: 'arrived', loop: this.path.closed }];
    }
    if (
      this.path.closed &&
      !this.finishSoonSaid &&
      remainingM <= this.earlyM &&
      remainingM > voiceConfig.arriveM + voiceConfig.minCallGapM
    ) {
      this.finishSoonSaid = true;
      return [{ kind: 'finishSoon', distanceM: remainingM }];
    }
    return [];
  }

  private callTurnNow(turn: Turn): Announcement {
    this.turnIndex++;
    const following = this.turnAt(this.turnIndex);
    const legM = following ? following.alongM - turn.alongM : Infinity;
    const joins = following !== undefined && legM <= voiceConfig.thenWithinM;
    // A short leg gets one call: the next turn's early call would follow this one at once (a joined turn was just
    // named too). Its "now" call still comes.
    if (legM <= this.earlyM) this.soonSaidIndex = this.turnIndex;
    const nextAtM = following ? following.alongM : this.path.totalM;
    const continueM = nextAtM - turn.alongM;
    return {
      kind: 'turnNow',
      turn: turn.kind,
      then: joins ? following.kind : null,
      continueM:
        !joins && continueM >= this.earlyM * voiceConfig.continueAfterEarlyShares
          ? continueM
          : null,
    };
  }
}
