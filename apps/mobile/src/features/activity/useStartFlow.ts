import type { ActivityType } from '@qabza/shared';
import { useState } from 'react';

import { getMotionAccess } from './motionSensor';
import { recorderEngine } from './recorder';
import { readMotionAsked } from './recordOptions';

/** What Start is waiting on before recording begins: a one-time rationale, or the countdown. */
export interface PendingStart {
  type: ActivityType;
  step: 'background' | 'motion' | 'countdown';
}

type StartStep = 'location' | 'background' | 'motion';

// Each check fails open: a permission we can't read never blocks recording.
const needsBackgroundRationale = () =>
  recorderEngine
    .getBackgroundAccess()
    .then((background) => background === 'undetermined')
    .catch(() => false);

const needsMotionRationale = async () =>
  !(await readMotionAsked()) && (await getMotionAccess()) === 'ask';

/**
 * The steps after location access, in order: background rationale (once), motion rationale (once), the countdown
 * (if chosen), then recording. `continueStart(type, after)` moves on from the step that just ended.
 */
export function useStartFlow(countdown: boolean, start: (type: ActivityType) => void) {
  const [pending, setPending] = useState<PendingStart | null>(null);
  const [asking, setAsking] = useState(false);

  const begin = (type: ActivityType) => {
    setPending(null);
    start(type);
  };

  const continueStart = async (type: ActivityType, after: StartStep) => {
    if (after === 'location' && (await needsBackgroundRationale())) {
      setPending({ type, step: 'background' });
      return;
    }
    if (after !== 'motion' && (await needsMotionRationale())) {
      setPending({ type, step: 'motion' });
      return;
    }
    if (countdown) setPending({ type, step: 'countdown' });
    else begin(type);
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
