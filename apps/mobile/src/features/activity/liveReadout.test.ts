import { beforeEach, describe, expect, it, vi } from 'vitest';

import { en } from '@/i18n/strings/en';

import type { LocalActivity } from './types';

const app = vi.hoisted(() => ({ currentState: 'background' }));
const claim = vi.hoisted(() => ({ areaM2: 0, startsInM: null as number | null, distanceM: 0 }));
const store = vi.hoisted(() => ({ activity: null as LocalActivity | null }));
const updateNotice = vi.hoisted(() => vi.fn<(text: { title: string; body: string }) => void>());
vi.mock('react-native', () => ({ AppState: app }));
vi.mock('./activityDb', () => ({ getActivityDb: () => Promise.resolve({}) }));
vi.mock('./activityStore', () => ({
  getUnfinishedActivity: () => Promise.resolve(store.activity),
}));
vi.mock('./engine/recordingNotice', () => ({ updateRecordingNotice: updateNotice }));
vi.mock('./liveActivity', () => ({ liveActivity: null }));
vi.mock('./liveClaim', () => ({ liveClaim: () => ({ ...claim }) }));
vi.mock('@/i18n/language', () => ({ currentStrings: () => en }));

const { endLiveReadout, feedLiveReadout, sendLiveReadout } = await import('./liveReadout');

const t0 = 1_764_500_000_000;
const recording: LocalActivity = {
  id: 'a1',
  type: 'walk',
  status: 'recording',
  startedAtMs: t0,
  endedAtMs: null,
  activeMs: 0,
  runStartedAtMs: t0,
  segment: 0,
  name: null,
  steps: null,
};

// The first S22 walk: the notification's numbers froze with the app in the background, because only React sent them.
describe('feedLiveReadout (the location task, no React)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: t0 + 60_000 });
    endLiveReadout();
    updateNotice.mockClear();
    app.currentState = 'background';
    store.activity = recording;
    Object.assign(claim, { areaM2: 1100, startsInM: null, distanceM: 94 });
  });

  it('sends new numbers with the app in the background, every 3 s', async () => {
    await feedLiveReadout();
    expect(updateNotice).toHaveBeenCalledTimes(1);
    expect(updateNotice.mock.lastCall?.[0].body).toContain('94 m');
    for (let s = 1; s <= 20; s++) {
      vi.advanceTimersByTime(1000);
      claim.distanceM += 2;
      await feedLiveReadout();
    }
    expect(updateNotice).toHaveBeenCalledTimes(7);
    expect(updateNotice.mock.lastCall?.[0].body).toContain('130 m');
  });

  it('leaves it to the open app, and shares its throttle', async () => {
    app.currentState = 'active';
    await feedLiveReadout();
    expect(updateNotice).not.toHaveBeenCalled();
    sendLiveReadout({ phase: 'active', activity: recording, elapsedMs: 60_000, claim }, en);
    app.currentState = 'background';
    vi.advanceTimersByTime(1000);
    claim.distanceM += 2;
    await feedLiveReadout();
    expect(updateNotice).toHaveBeenCalledTimes(1);
  });

  it('sends nothing while paused or with nothing unfinished', async () => {
    store.activity = { ...recording, status: 'paused', runStartedAtMs: null };
    await feedLiveReadout();
    store.activity = null;
    await feedLiveReadout();
    expect(updateNotice).not.toHaveBeenCalled();
  });
});
