import { describe, expect, it } from 'vitest';

import { activityStatusText } from './activityStatusText';

describe('activityStatusText', () => {
  it('shows the claimed area once capture is done', () => {
    expect(activityStatusText({ status: 'done', claimedM2: 700 })).toBe('+700 m² claimed');
    expect(activityStatusText({ status: 'done', claimedM2: 0 })).toBe('Nothing new claimed');
  });

  it('says where an unfinished capture stands', () => {
    expect(activityStatusText({ status: 'pending', claimedM2: null })).toBe('Capturing…');
    expect(activityStatusText({ status: 'processing', claimedM2: null })).toBe('Capturing…');
    expect(activityStatusText({ status: 'failed', claimedM2: null })).toBe("Capture didn't finish");
    expect(activityStatusText({ status: 'rejected', claimedM2: null })).toBe('Not counted');
  });

  it("says when part of a flagged activity didn't count", () => {
    expect(activityStatusText({ status: 'done', claimedM2: 700, flags: ['vehicle_speed'] })).toBe(
      "+700 m² claimed · part didn't count",
    );
    expect(
      activityStatusText({ status: 'done', claimedM2: 0, flags: ['mock_location'], distanceM: 0 }),
    ).toBe("Didn't count");
    expect(
      activityStatusText({ status: 'pending', claimedM2: null, flags: ['mock_location'] }),
    ).toBe('Capturing…');
  });
});
