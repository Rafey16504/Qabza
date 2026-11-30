import { describe, expect, it } from 'vitest';

import { toLocationAccess } from './locationAccess';

describe('toLocationAccess', () => {
  it('is checking until the permission has been read', () => {
    expect(toLocationAccess(null)).toBe('checking');
  });

  it('is granted when granted, whatever canAskAgain says', () => {
    expect(toLocationAccess({ granted: true, canAskAgain: false })).toBe('granted');
  });

  it('asks while the system can still show its prompt', () => {
    expect(toLocationAccess({ granted: false, canAskAgain: true })).toBe('ask');
  });

  it('is blocked once only the settings app can change it', () => {
    expect(toLocationAccess({ granted: false, canAskAgain: false })).toBe('blocked');
  });
});
