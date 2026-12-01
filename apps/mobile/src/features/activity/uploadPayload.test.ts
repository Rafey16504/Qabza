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
    expect(isPermanentUploadError(new Error('offline'))).toBe(false);
    expect(isPermanentUploadError(null)).toBe(false);
  });
});
