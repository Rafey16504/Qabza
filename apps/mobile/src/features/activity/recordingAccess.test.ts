import { describe, expect, it } from 'vitest';

import { needsBackgroundAsk, prestartNotice, type RecordingAccess } from './recordingAccess';

const fresh: RecordingAccess = {
  location: 'ask',
  locationAsked: false,
  servicesOn: true,
  background: 'undetermined',
  backgroundAsked: false,
};
const located: RecordingAccess = { ...fresh, location: 'granted', locationAsked: true };

describe('needsBackgroundAsk', () => {
  it('asks once while the system can still ask', () => {
    expect(needsBackgroundAsk(fresh)).toBe(true);
  });

  it('never asks again after an answer, even when Android still reports it askable', () => {
    // "Not now", or back from Android's settings page on "Allow only while using the app".
    expect(needsBackgroundAsk({ background: 'undetermined', backgroundAsked: true })).toBe(false);
  });

  it('skips the question when it is already allowed or only Settings can change it', () => {
    expect(needsBackgroundAsk({ background: 'granted', backgroundAsked: false })).toBe(false);
    expect(needsBackgroundAsk({ background: 'denied', backgroundAsked: false })).toBe(false);
  });
});

describe('prestartNotice', () => {
  it('stays quiet before any question and while reading', () => {
    expect(prestartNotice(fresh)).toBeNull();
    expect(prestartNotice({ ...fresh, location: 'checking', locationAsked: true })).toBeNull();
    expect(
      prestartNotice({ ...located, background: 'checking', backgroundAsked: true }),
    ).toBeNull();
  });

  it('shows location first once it was asked', () => {
    expect(prestartNotice({ ...fresh, locationAsked: true })).toBe('locationAsk');
    expect(prestartNotice({ ...fresh, location: 'blocked', locationAsked: true })).toBe(
      'locationBlocked',
    );
  });

  it("says the phone's Location is off, before anything about the screen", () => {
    expect(prestartNotice({ ...located, servicesOn: false, backgroundAsked: true })).toBe(
      'servicesOff',
    );
    // Without the permission that comes first: turning Location on alone wouldn't help.
    expect(prestartNotice({ ...fresh, locationAsked: true, servicesOn: false })).toBe(
      'locationAsk',
    );
  });

  it('shows screen-off recording off after the answer ("While using" included)', () => {
    expect(prestartNotice({ ...located, backgroundAsked: true })).toBe('backgroundOff');
    expect(prestartNotice({ ...located, background: 'denied' })).toBe('backgroundOff');
    expect(prestartNotice({ ...located, background: 'undetermined' })).toBeNull();
  });

  it('is quiet when everything is allowed', () => {
    expect(prestartNotice({ ...located, background: 'granted', backgroundAsked: true })).toBeNull();
  });
});
