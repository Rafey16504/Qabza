import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import { inboxReasonText } from './inboxReasonText';

describe('inboxReasonText', () => {
  it('gives one sentence per anti-cheat flag', () => {
    expect(
      inboxReasonText({ reason: 'flagged', flags: ['vehicle_speed', 'phone_vehicle'] }, en),
    ).toEqual([en.flags.vehicle_speed, en.flags.phone_vehicle]);
  });

  it('falls back to the general flagged sentence when no flag is known to this app', () => {
    expect(inboxReasonText({ reason: 'flagged', flags: [] }, en)).toEqual([
      en.inbox.reasons.flagged,
    ]);
  });

  it.each(['capture_failed', 'privacy_zones', 'too_short', 'too_late', 'other'] as const)(
    'has a sentence for %s',
    (reason) => {
      expect(inboxReasonText({ reason, flags: [] }, en)).toEqual([en.inbox.reasons[reason]]);
    },
  );
});
