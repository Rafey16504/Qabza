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
});
