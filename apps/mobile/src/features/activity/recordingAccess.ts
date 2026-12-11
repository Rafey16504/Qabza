import type { LocationAccess } from '@/features/map/locationAccess';

import type { BackgroundAccess } from './engine/RecorderEngine';

/**
 * What the phone allows for recording, plus which questions were asked before (remembered on this phone, so each
 * is asked once). `background` is 'checking' until read.
 */
export interface RecordingAccess {
  location: LocationAccess;
  locationAsked: boolean;
  /** The phone's own Location switch. */
  servicesOn: boolean;
  background: BackgroundAccess | 'checking';
  backgroundAsked: boolean;
}

/** The quiet line on the pre-start panel when recording access is short, replacing a full-screen rationale. */
export type PrestartNotice =
  'locationAsk' | 'locationBlocked' | 'servicesOff' | 'backgroundOff' | null;

/**
 * Whether Start shows the full-screen background rationale: only once, and only while the system can still ask.
 * Android keeps "Allow only while using the app" as askable (canAskAgain) after the settings page, which is why the
 * answer is remembered rather than read from the system.
 */
export function needsBackgroundAsk(
  access: Pick<RecordingAccess, 'background' | 'backgroundAsked'>,
) {
  return !access.backgroundAsked && access.background === 'undetermined';
}

/**
 * The pre-start line: location first (nothing records without the permission and the phone's Location switch), then screen-off recording. Nothing before a
 * question was asked (Start asks it), and nothing while a permission is still being read.
 */
export function prestartNotice(access: RecordingAccess): PrestartNotice {
  if (access.location === 'checking') return null;
  if (access.location !== 'granted') {
    if (!access.locationAsked) return null;
    return access.location === 'blocked' ? 'locationBlocked' : 'locationAsk';
  }
  if (!access.servicesOn) return 'servicesOff';
  if (access.background === 'checking' || access.background === 'granted') return null;
  return access.backgroundAsked || access.background === 'denied' ? 'backgroundOff' : null;
}
