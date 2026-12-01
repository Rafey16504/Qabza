import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { activityFlags, activityFlagsSchema, flagReason } from './activityFlags';

describe('activityFlagsSchema', () => {
  it('keeps known flags in order', () => {
    expect(activityFlagsSchema.parse(['vehicle_speed', 'mock_location'])).toEqual([
      'vehicle_speed',
      'mock_location',
    ]);
  });

  it('skips flags a newer server might add', () => {
    expect(activityFlagsSchema.parse(['teleport_v2', 'impossible_acceleration'])).toEqual([
      'impossible_acceleration',
    ]);
  });

  it('rejects anything that is not a list of strings', () => {
    expect(activityFlagsSchema.safeParse(null).success).toBe(false);
    expect(activityFlagsSchema.safeParse([1]).success).toBe(false);
  });
});

describe('flagReason', () => {
  it('gives every flag its own sentence that says what earned nothing', () => {
    const reasons = activityFlags.map((flag) => flagReason(flag, en));
    expect(new Set(reasons).size).toBe(activityFlags.length);
    for (const reason of reasons) expect(reason).toMatch(/earned nothing\.$/);
  });

  it('has a distinct Urdu sentence for every flag', () => {
    const reasons = activityFlags.map((flag) => flagReason(flag, ur));
    expect(new Set(reasons).size).toBe(activityFlags.length);
    for (const reason of reasons) expect(reason).toMatch(/[\u0600-\u06FF]/);
  });
});
