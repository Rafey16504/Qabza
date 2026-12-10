import type { ActivityType } from '@qabza/shared';
import { useState } from 'react';

import { readPushPermission } from '@/features/notifications/pushClient';

import { getMotionAccess } from './motionSensor';
import { recorderEngine } from './recorder';
import { needsBackgroundAsk } from './recordingAccess';
import { readBackgroundAsked, readMotionAsked, readNotificationsAsked } from './recordOptions';
import { nextStartStep, type StartNeeds, type StartStep } from './startSteps';

/** What Start is waiting on before recording begins: a one-time rationale, or the countdown. */
export interface PendingStart {
  type: ActivityType;
  step: 'background' | 'notifications' | 'motion' | 'countdown';
}

// Each check fails open: a permission we can't read never blocks recording. Every question is asked once (step 46).
const needsBackgroundRationale = async () =>
  needsBackgroundAsk({
    backgroundAsked: await readBackgroundAsked(),
    background: await recorderEngine.getBackgroundAccess().catch(() => 'granted' as const),
  });

// Android 13+ hides the recording's foreground-service notification (shade and lock screen) without this
// permission. iOS shows recording through the Live Activity and the location indicator, which need none.
const needsNotificationsRationale = async () =>
  process.env.EXPO_OS === 'android' &&
  !(await readNotificationsAsked()) &&
  (await readPushPermission().catch(() => 'granted' as const)) === 'undetermined';

const needsMotionRationale = async () =>
  !(await readMotionAsked()) && (await getMotionAccess()) === 'ask';

async function readNeeds(): Promise<StartNeeds> {
  const [background, notifications, motion] = await Promise.all([
    needsBackgroundRationale(),
    needsNotificationsRationale(),
    needsMotionRationale(),
  ]);
  return { background, notifications, motion };
}

/**
 * The steps after location access, in order (`startSteps.ts`): background, notification and motion rationales (each
 * once), the countdown (if chosen), then recording. `continueStart(type, after)` moves on from the step that ended.
 */
export function useStartFlow(countdown: boolean, start: (type: ActivityType) => void) {
  const [pending, setPending] = useState<PendingStart | null>(null);
  const [asking, setAsking] = useState(false);

  const begin = (type: ActivityType) => {
    setPending(null);
    start(type);
  };

  const continueStart = async (type: ActivityType, after: StartStep) => {
    const next = nextStartStep(after, await readNeeds(), countdown);
    if (next === 'record') begin(type);
    else setPending({ type, step: next });
  };

  return {
    pending,
    asking,
    setAsking,
    begin,
    cancel: () => {
      setPending(null);
    },
    continueStart,
  };
}
