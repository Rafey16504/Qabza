import { describe, expect, it } from 'vitest';

import { recorderConfig } from './recorderConfig';
import type { StoredPoint } from './types';
import { buildTrailUpload } from './uploadPayload';
import { isPermanentUploadError, retryDelayMs } from './uploadPolicy';
import type { QueuedUpload } from './uploadStore';

const t0 = 1_764_500_000_000;
const activity: QueuedUpload = {
  id: '0b8f3c2e-5d1a-4c3b-9f6e-2a7d8e9f0a1b',
  type: 'walk',
  startedAtMs: t0,
  endedAtMs: t0 + 60_000,
  attempts: 0,
  name: null,
  note: null,
  motion: [],
  steps: null,
};
let nextId = 1;
const fix = (offsetMs: number, segment = 0): StoredPoint => ({
  id: nextId++,
  segment,
  tsMs: t0 + offsetMs,
  lat: 31.5 + offsetMs / 1e8,
  lng: 74.3,
  accuracyM: 5,
  speedMps: 1,
  mocked: false,
});

describe('buildTrailUpload', () => {
  it('builds a valid upload without local row ids', () => {
    const result = buildTrailUpload(activity, [fix(1000), fix(2000), fix(3000, 1)]);
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    expect(result.upload.clientId).toBe(activity.id);
    expect(result.upload.points).toHaveLength(3);
    expect(result.upload.points[0]).not.toHaveProperty('id');
    expect(result.upload.points[2]?.segment).toBe(1);
  });

  it('sends the name, a non-blank note and motion hints (a vehicle stretch split off)', () => {
    const points = Array.from({ length: 100 }, (_, i) => fix(1000 * (i + 1)));
    const result = buildTrailUpload(
      {
        ...activity,
        name: 'Evening walk',
        note: '  ',
        motion: [
          { fromMs: t0, toMs: t0 + 10_000, kind: 'foot' },
          { fromMs: t0 + 10_500, toMs: t0 + 80_500, kind: 'vehicle' },
          { fromMs: t0 + 80_600, toMs: t0 + 100_000, kind: 'foot' },
        ],
      },
      points,
    );
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    expect(result.upload.name).toBe('Evening walk');
    expect(result.upload).not.toHaveProperty('note');
    expect(result.upload.motion).toEqual([
      { segment: 0, kind: 'foot' },
      { segment: 1, kind: 'vehicle' },
      { segment: 2, kind: 'foot' },
    ]);
  });

  it('sends the step total on foot, never on a ride or when it is out of range', () => {
    const points = [fix(1000), fix(2000)];
    const steps = (patch: Partial<QueuedUpload>) => {
      const result = buildTrailUpload({ ...activity, ...patch }, points);
      return result.kind === 'ready' ? result.upload.steps : 'not ready';
    };
    expect(steps({ steps: 1234 })).toBe(1234);
    expect(steps({ steps: null })).toBeUndefined();
    expect(steps({ type: 'cycle', steps: 1234 })).toBeUndefined();
    expect(steps({ steps: 0 })).toBeUndefined();
    expect(steps({ steps: 10_000_000 })).toBeUndefined();
  });

  it('is empty with no fixes, one fix, or only single-fix segments', () => {
    expect(buildTrailUpload(activity, []).kind).toBe('empty');
    expect(buildTrailUpload(activity, [fix(1000)]).kind).toBe('empty');
    expect(buildTrailUpload(activity, [fix(1000, 0), fix(2000, 1)]).kind).toBe('empty');
  });

  it('drops a stale cached fix from before the start', () => {
    const stale = fix(-recorderConfig.staleFixToleranceMs - 1);
    const result = buildTrailUpload(activity, [stale, fix(1000), fix(2000)]);
    expect(result.kind === 'ready' && result.upload.points.length).toBe(2);
  });

  it('widens the span to fixes just outside it (GPS time vs phone clock)', () => {
    const result = buildTrailUpload(activity, [fix(-2000), fix(1000), fix(61_000)]);
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    expect(result.upload.startedAtMs).toBe(t0 - 2000);
    expect(result.upload.endedAtMs).toBe(t0 + 61_000);
  });

  it('is invalid when the schema refuses it', () => {
    const outOfOrder = [fix(2000), fix(1000)];
    expect(buildTrailUpload(activity, outOfOrder).kind).toBe('invalid');
  });
});

describe('upload policy', () => {
  it('backs off by doubling up to the cap', () => {
    expect(retryDelayMs(1)).toBe(recorderConfig.uploadRetryBaseMs);
    expect(retryDelayMs(2)).toBe(recorderConfig.uploadRetryBaseMs * 2);
    expect(retryDelayMs(50)).toBe(recorderConfig.uploadRetryMaxMs);
  });

  it('treats validation errors as permanent and everything else as retryable', () => {
    expect(isPermanentUploadError({ code: '22023', message: 'bad' })).toBe(true);
    expect(isPermanentUploadError({ code: '22P02' })).toBe(true);
    expect(isPermanentUploadError({ code: '', message: 'TypeError: Network request failed' })).toBe(
      false,
    );
    expect(isPermanentUploadError({ code: '42501' })).toBe(false);
    // Step 56: a build under the server's minimum keeps its trail and uploads after the update.
    expect(isPermanentUploadError({ code: 'QB426' })).toBe(false);
    expect(isPermanentUploadError(new Error('offline'))).toBe(false);
    expect(isPermanentUploadError(null)).toBe(false);
  });
});
