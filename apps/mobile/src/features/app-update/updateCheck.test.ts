import { describe, expect, it, vi } from 'vitest';

import {
  gateState,
  isVersionBelow,
  minVersionSchema,
  resolveMinVersion,
  type AppBuild,
  type MinVersion,
} from './updateCheck';

const android = (version: string): AppBuild => ({ platform: 'android', version });
const min = (minVersion: string, storeUrl = ''): MinVersion => ({ minVersion, storeUrl });

function sources(fetchMin: () => Promise<MinVersion | null>, cached: MinVersion | null) {
  let stored = cached;
  return {
    fetchMin,
    readCached: vi.fn(() => Promise.resolve(stored)),
    writeCached: vi.fn((value: MinVersion) => {
      stored = value;
      return Promise.resolve();
    }),
    stored: () => stored,
  };
}

describe('isVersionBelow', () => {
  it('compares each part as a number', () => {
    expect(isVersionBelow('1.9.0', '1.10.0')).toBe(true);
    expect(isVersionBelow('1.10.0', '1.9.0')).toBe(false);
    expect(isVersionBelow('1.7.0', '1.7.0')).toBe(false);
    expect(isVersionBelow('1.6.9', '1.7.0')).toBe(true);
    expect(isVersionBelow('2.0.0', '1.99.99')).toBe(false);
  });

  it('never calls an unreadable version older (fail open)', () => {
    expect(isVersionBelow('dev', '1.7.0')).toBe(false);
    expect(isVersionBelow('1.6.0', 'latest')).toBe(false);
    expect(isVersionBelow('1.6', '1.7.0')).toBe(false);
  });
});

describe('minVersionSchema', () => {
  it('takes an empty or https store link only', () => {
    expect(minVersionSchema.safeParse(min('1.7.0')).success).toBe(true);
    expect(
      minVersionSchema.safeParse(min('1.7.0', 'https://play.google.com/store/apps/details?id=x'))
        .success,
    ).toBe(true);
    expect(minVersionSchema.safeParse(min('1.7.0', 'http://example.test')).success).toBe(false);
    expect(minVersionSchema.safeParse(min('1.7')).success).toBe(false);
  });
});

describe('resolveMinVersion', () => {
  it("remembers the server's answer", async () => {
    const s = sources(() => Promise.resolve(min('1.7.0')), null);
    expect(await resolveMinVersion(s)).toEqual(min('1.7.0'));
    expect(s.stored()).toEqual(min('1.7.0'));
  });

  it('remembers a lowered minimum too, so a lifted block lifts offline', async () => {
    const s = sources(() => Promise.resolve(min('0.0.0')), min('1.7.0'));
    expect(await resolveMinVersion(s)).toEqual(min('0.0.0'));
    expect(s.stored()).toEqual(min('0.0.0'));
  });

  it('fails open with nothing remembered: no network means no minimum', async () => {
    const s = sources(() => Promise.reject(new Error('Network request failed')), null);
    expect(await resolveMinVersion(s)).toBeNull();
    expect(s.writeCached).not.toHaveBeenCalled();
  });

  it('keeps a block already seen when offline or the answer is bad', async () => {
    const offline = sources(() => Promise.reject(new Error('timeout')), min('1.7.0'));
    expect(await resolveMinVersion(offline)).toEqual(min('1.7.0'));
    const malformed = sources(() => Promise.resolve(null), min('1.7.0'));
    expect(await resolveMinVersion(malformed)).toEqual(min('1.7.0'));
    expect(malformed.writeCached).not.toHaveBeenCalled();
  });
});

describe('gateState', () => {
  it('blocks a build under the minimum, with the store link', () => {
    expect(gateState(android('1.6.0'), min('1.7.0', 'https://store.test/q'), false)).toEqual({
      kind: 'blocked',
      storeUrl: 'https://store.test/q',
    });
  });

  it('waits while an activity is recording or paused', () => {
    expect(gateState(android('1.6.0'), min('1.7.0'), true)).toEqual({
      kind: 'waitingForRecording',
    });
  });

  it('stays open at or over the minimum, with no minimum, or with no known build', () => {
    expect(gateState(android('1.7.0'), min('1.7.0'), false)).toEqual({ kind: 'open' });
    expect(gateState(android('1.10.0'), min('1.9.0'), false)).toEqual({ kind: 'open' });
    expect(gateState(android('1.6.0'), null, false)).toEqual({ kind: 'open' });
    expect(gateState(null, min('1.7.0'), false)).toEqual({ kind: 'open' });
  });
});
