import type { Strings, Units } from '@/i18n/strings/en';

import type { Announcement, GuideNext } from './routeGuide';

/** "80 metres" (to 10 m under 100 m, else to 50 m), then "1.5 kilometres": easy to take in while moving. */
export function spokenDistance(distanceM: number, units: Units): string {
  if (distanceM < 100)
    return `${String(Math.max(10, Math.round(distanceM / 10) * 10))} ${units.spokenM}`;
  const rounded = Math.round(distanceM / 50) * 50;
  if (rounded < 1000) return `${String(rounded)} ${units.spokenM}`;
  const km = Math.round(distanceM / 100) / 10;
  if (km === 1) return units.spokenOneKm;
  return `${Number.isInteger(km) ? String(km) : km.toFixed(1)} ${units.spokenKm}`;
}

function nextPhrase(next: GuideNext, t: Strings): string {
  const distance = spokenDistance(next.distanceM, t.units);
  if (next.kind === 'turn') return t.voice.inDistance(distance, t.voice.turn[next.turn]);
  return next.loop ? t.voice.loopClosingIn(distance) : t.voice.finishIn(distance);
}

/** The sentence spoken for an announcement. */
export function voicePhrase(announcement: Announcement, t: Strings): string {
  const { voice, units } = t;
  switch (announcement.kind) {
    case 'joined':
      return `${voice.onRoute} ${nextPhrase(announcement.next, t)}`;
    case 'backOnRoute':
      return `${voice.backOnRoute} ${nextPhrase(announcement.next, t)}`;
    case 'turnSoon':
      return voice.inDistance(
        spokenDistance(announcement.distanceM, units),
        voice.turn[announcement.turn],
      );
    case 'turnNow': {
      const turn = voice.turnStart[announcement.turn];
      if (announcement.then) return voice.nowThen(turn, voice.turn[announcement.then]);
      if (announcement.continueM !== null) {
        return voice.nowContinue(turn, spokenDistance(announcement.continueM, units));
      }
      return voice.now(turn);
    }
    case 'offRoute':
      return voice.offRoute;
    case 'finishSoon':
      return voice.loopClosingIn(spokenDistance(announcement.distanceM, units));
    case 'arrived':
      return announcement.loop ? voice.loopClosed : voice.arrived;
  }
}
