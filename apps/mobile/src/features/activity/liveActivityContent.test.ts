import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import {
  liveActivityContent,
  liveActivityLabels,
  liveActivityNeedsUpdate,
  showsLiveActivity,
} from './liveActivityContent';
import { recorderConfig } from './recorderConfig';
import type { LocalActivity } from './types';

const t0 = 1_764_500_000_000;
const activity = (patch: Partial<LocalActivity> = {}): LocalActivity => ({
  id: 'a1',
  type: 'run',
  status: 'recording',
  startedAtMs: t0,
  endedAtMs: null,
  activeMs: 60_000,
  runStartedAtMs: t0 + 120_000,
  segment: 1,
  name: null,
  ...patch,
});
const input = (patch: Partial<LocalActivity> = {}) => ({
  activity: activity(patch),
  distanceM: 3421,
  elapsedMs: 754_000,
  claimEstimateM2: 12_000,
});

describe('showsLiveActivity', () => {
  it('shows while unfinished, on the save screen too', () => {
    expect(showsLiveActivity('active', activity())).toBe(true);
    expect(showsLiveActivity('reviewing', activity({ status: 'paused' }))).toBe(true);
    expect(showsLiveActivity('interrupted', activity({ status: 'paused' }))).toBe(true);
  });
  it('ends once saved, idle or still loading', () => {
    expect(showsLiveActivity('finished', activity({ status: 'finished' }))).toBe(false);
    expect(showsLiveActivity('active', activity({ status: 'finished' }))).toBe(false);
    expect(showsLiveActivity('idle', null)).toBe(false);
    expect(showsLiveActivity('loading', activity())).toBe(false);
  });
});

describe('liveActivityContent', () => {
  it('labels the estimate as one and counts the clock from the banked time', () => {
    const content = liveActivityContent(input(), en);
    expect(content.paused).toBe(false);
    expect(content.status).toBe(en.record.recording(en.activityTypes.noun.run));
    expect(content.estimateSpoken).toContain(en.record.claimEstimate);
    expect(content.distance).toBe(`3.42 ${en.units.km}`);
    expect(content.timerStartMs).toBe(t0 + 120_000 - 60_000);
  });
  it('shows a fixed time while paused', () => {
    const content = liveActivityContent(input({ status: 'paused', runStartedAtMs: null }), en);
    expect(content.paused).toBe(true);
    expect(content.status).toBe(en.record.paused);
    expect(content.timerStartMs).toBeNull();
    expect(content.elapsed).toBe('12:34');
  });
  it('carries numbers and words only, never a place', () => {
    const values = Object.values(liveActivityContent(input(), en));
    expect(
      values.every((v) => v === null || ['string', 'number', 'boolean'].includes(typeof v)),
    ).toBe(true);
  });
  it('uses the activity type symbol and the recorder labels', () => {
    expect(liveActivityLabels('cycle', en)).toEqual({
      symbol: 'figure.outdoor.cycle',
      estimateLabel: en.record.claimEstimate,
      distanceLabel: en.record.stats.distance,
      timeLabel: en.record.stats.time,
    });
  });
});

describe('liveActivityNeedsUpdate', () => {
  const content = liveActivityContent(input(), en);
  const sent = { content, atMs: t0 };
  it('sends pause and resume at once', () => {
    const paused = liveActivityContent(input({ status: 'paused', runStartedAtMs: null }), en);
    expect(liveActivityNeedsUpdate(sent, paused, t0 + 1)).toBe(true);
  });
  it('throttles number changes', () => {
    const moved = { ...content, distance: '3.50 km' };
    expect(liveActivityNeedsUpdate(sent, moved, t0 + 1000)).toBe(false);
    expect(liveActivityNeedsUpdate(sent, moved, t0 + recorderConfig.liveActivityMinUpdateMs)).toBe(
      true,
    );
  });
  it('sends nothing when nothing shown changed (the clock counts by itself)', () => {
    expect(liveActivityNeedsUpdate(sent, { ...content, elapsed: '20:00' }, t0 + 60_000)).toBe(
      false,
    );
  });
});

describe('Live Activity attributes', () => {
  it('match between the app module and the widget extension', () => {
    const read = (path: string) =>
      readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
        .split('\n')
        .filter((line) => !line.startsWith('//'))
        .join('\n');
    expect(read('../../../targets/live-activity/QabzaRecordingAttributes.swift')).toBe(
      read('../../../modules/qabza-live-activity/ios/QabzaRecordingAttributes.swift'),
    );
  });
});
