// Plain modules only: this file loads before the router, in the headless task runtime too.
import { getActivityDb } from '@/features/activity/activityDb';
import { getPointsAfter, getUnfinishedActivity } from '@/features/activity/activityStore';
import { readRecordOptions } from '@/features/activity/recordOptions';
import { currentStrings } from '@/i18n/language';

import { readFollowedRoute } from '../followedRoute';

import { createRouteGuide, type Announcement, type RouteGuide } from './routeGuide';
import { voicePhrase } from './voicePhrases';
import { speakDirection, stopDirections } from './voiceOutput';

// Voice directions for the recording, one guide per JS runtime, fed from SQLite like the live claim estimate: the
// location task feeds it after storing each batch, so directions keep coming with the screen off. The first read in a
// runtime (or after the followed route changes) only catches up, so a restarted app doesn't repeat old directions.
// Muted, the guide still follows along (unmuting mid-route picks up at the right turn), it just says nothing.

interface Current {
  activityId: string;
  routeId: string;
  lastId: number;
  guide: RouteGuide;
  catchingUp: boolean;
}

let current: Current | null = null;
let queue: Promise<void> = Promise.resolve();

async function feed(): Promise<void> {
  const db = await getActivityDb();
  const activity = await getUnfinishedActivity(db);
  const route = await readFollowedRoute();
  if (!activity || !route) {
    current = null;
    return;
  }
  if (current?.activityId !== activity.id || current.routeId !== route.id) {
    current = {
      activityId: activity.id,
      routeId: route.id,
      lastId: 0,
      guide: createRouteGuide(route.lines, activity.type),
      catchingUp: true,
    };
  }
  const fresh = await getPointsAfter(db, activity.id, current.lastId);
  const last = fresh.at(-1);
  if (last) current.lastId = last.id;
  // A batch can hold several fixes (the screen was off): only the newest fix's directions are still worth saying.
  let latest: Announcement[] = [];
  for (const point of fresh) {
    const said = current.guide.add(point);
    if (said.length > 0) latest = said;
  }
  const catchingUp = current.catchingUp;
  current.catchingUp = false;
  if (catchingUp || latest.length === 0) return;
  if (!(await readRecordOptions()).voiceDirections) return;
  const t = currentStrings();
  speakDirection(latest.map((announcement) => voicePhrase(announcement, t)).join(' '));
}

/** Reads new fixes into the directions (calls run one at a time). Never throws. */
export function feedRouteVoice(): Promise<void> {
  queue = queue.then(feed).catch((error: unknown) => {
    console.warn('Voice directions failed', error);
  });
  return queue;
}

/** Sign out, or the recording ended: forget the guide and cut off anything being said. */
export function resetRouteVoice(): void {
  current = null;
  stopDirections();
}
