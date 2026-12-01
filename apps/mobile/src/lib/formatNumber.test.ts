import { describe, expect, it } from 'vitest';

import { formatCount, groupThousands } from './formatNumber';

describe('groupThousands', () => {
  it('groups the whole part only', () => {
    expect(groupThousands(0)).toBe('0');
    expect(groupThousands(999)).toBe('999');
    expect(groupThousands(1000)).toBe('1,000');
    expect(groupThousands(1_284_000)).toBe('1,284,000');
    expect(groupThousands('12345.6789')).toBe('12,345.6789');
    expect(groupThousands(-12345)).toBe('-12,345');
  });
});

describe('formatCount', () => {
  it('pluralises on exactly one', () => {
    expect(formatCount(0, 'activity', 'activities')).toBe('0 activities');
    expect(formatCount(1, 'activity', 'activities')).toBe('1 activity');
    expect(formatCount(2, 'activity', 'activities')).toBe('2 activities');
    expect(formatCount(1284, 'activity', 'activities')).toBe('1,284 activities');
  });
});
