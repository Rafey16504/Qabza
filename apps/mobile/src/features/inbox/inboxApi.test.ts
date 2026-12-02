import { describe, expect, it } from 'vitest';

import { parseInboxRows } from './inboxApi';

const row = {
  id: 'a1',
  type: 'walk',
  started_at: '2026-11-03T08:00:00+00:00',
  name: 'Evening walk',
  reason: 'too_short',
  flags: [],
  distance_m: 812.5,
  moving_s: 400,
};

describe('parseInboxRows', () => {
  it('maps a row', () => {
    expect(parseInboxRows([row])).toEqual([
      {
        id: 'a1',
        type: 'walk',
        startedAtMs: Date.parse('2026-11-03T08:00:00+00:00'),
        name: 'Evening walk',
        reason: 'too_short',
        flags: [],
        distanceM: 812.5,
        movingS: 400,
      },
    ]);
  });

  it('reads an unknown reason (a newer server) as other, and skips unknown flags', () => {
    const [item] = parseInboxRows([
      { ...row, reason: 'something_new', flags: ['vehicle_speed', 'teleport'], name: null },
    ]);
    expect(item?.reason).toBe('other');
    expect(item?.flags).toEqual(['vehicle_speed']);
    expect(item?.name).toBeNull();
  });

  it('drops malformed rows and handles a non-array', () => {
    expect(parseInboxRows([{ ...row, type: 'swim' }, row])).toHaveLength(1);
    expect(parseInboxRows(null)).toEqual([]);
  });
});
