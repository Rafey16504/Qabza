import type { ActivityType } from '@qabza/shared';

import { requestPushPermission } from '@/features/notifications/pushClient';

import { BackgroundRationale } from './BackgroundRationale';
import { MotionRationale } from './MotionRationale';
import { NotificationRationale } from './NotificationRationale';
import { requestMotionAccess } from './motionSensor';
import { recorderEngine } from './recorder';
import { writeBackgroundAsked, writeMotionAsked, writeNotificationsAsked } from './recordOptions';
import type { StartStep } from './startSteps';

interface StartRationaleProps {
  step: 'background' | 'notifications' | 'motion';
  type: ActivityType;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  /** Moves on from this step (useStartFlow.continueStart). */
  onDone: (type: ActivityType, after: StartStep) => void;
}

/** The asked flag is written first on either answer, so the question never returns (step 46). */
const ask = (markAsked: () => Promise<void>, request: () => Promise<unknown>) =>
  markAsked()
    .then(request)
    .catch(() => undefined);

const steps = {
  background: {
    markAsked: writeBackgroundAsked,
    request: () => recorderEngine.requestBackgroundAccess(),
  },
  notifications: { markAsked: writeNotificationsAsked, request: requestPushPermission },
  motion: { markAsked: writeMotionAsked, request: requestMotionAccess },
} as const;

/** One of Start's one-time full-screen questions; either answer is remembered and moves on. */
export function StartRationale({ step, type, busy, setBusy, onDone }: StartRationaleProps) {
  const { markAsked, request } = steps[step];
  const next = () => {
    onDone(type, step);
  };
  const props = {
    busy,
    onContinue: () => {
      setBusy(true);
      void ask(markAsked, request).finally(() => {
        setBusy(false);
        next();
      });
    },
    onNotNow: () => {
      void markAsked().finally(next);
    },
  };
  if (step === 'background') return <BackgroundRationale {...props} />;
  if (step === 'notifications') return <NotificationRationale {...props} />;
  return <MotionRationale {...props} />;
}
