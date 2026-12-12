import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));

import { isMissingProfile } from './profileCache';

describe('isMissingProfile', () => {
  it('is true only for the "no rows" answer', () => {
    expect(isMissingProfile({ code: 'PGRST116', message: 'no rows' })).toBe(true);
    expect(isMissingProfile({ code: '', message: 'TypeError: Network request failed' })).toBe(
      false,
    );
    expect(isMissingProfile(new TypeError('Network request failed'))).toBe(false);
    expect(isMissingProfile(null)).toBe(false);
  });
});
