import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { activityStatusText } from './activityStatusText';

describe('activityStatusText', () => {
  it('shows the claimed area once capture is done', () => {
    expect(activityStatusText({ status: 'done', claimedM2: 700 }, en)).toBe('+700 m² claimed');
    expect(activityStatusText({ status: 'done', claimedM2: 0 }, en)).toBe('Nothing new claimed');
  });

  it('says where an unfinished capture stands', () => {
    expect(activityStatusText({ status: 'pending', claimedM2: null }, en)).toBe('Capturing…');
    expect(activityStatusText({ status: 'processing', claimedM2: null }, en)).toBe('Capturing…');
    expect(activityStatusText({ status: 'failed', claimedM2: null }, en)).toBe(
      "Capture didn't finish",
    );
    expect(activityStatusText({ status: 'rejected', claimedM2: null }, en)).toBe('Not counted');
  });

  it("says when part of a flagged activity didn't count", () => {
    expect(
      activityStatusText({ status: 'done', claimedM2: 700, flags: ['vehicle_speed'] }, en),
    ).toBe("+700 m² claimed · part didn't count");
    expect(
      activityStatusText(
        { status: 'done', claimedM2: 0, flags: ['mock_location'], distanceM: 0 },
        en,
      ),
    ).toBe("Didn't count");
    expect(
      activityStatusText({ status: 'pending', claimedM2: null, flags: ['mock_location'] }, en),
    ).toBe('Capturing…');
  });

  it('says the same in Urdu, with Western digits', () => {
    expect(activityStatusText({ status: 'done', claimedM2: 700 }, ur)).toBe('+700 مربع میٹر قبضہ');
  });
});
