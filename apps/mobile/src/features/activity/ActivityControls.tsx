import type { ActivityType } from '@qabza/shared';

import { useActivity } from './activityContext';
import { ActivitySummary } from './ActivitySummary';
import { PrestartPanel } from './PrestartPanel';
import { RecordingPanel } from './RecordingPanel';

interface ActivityControlsProps {
  /** Start goes through the screen, which may need to ask for permission first. */
  onStart: (type: ActivityType) => void;
}

/** The bottom panel of the Record tab, per recorder phase (the save screen replaces the whole tab). */
export function ActivityControls({ onStart }: ActivityControlsProps) {
  const { phase, activity } = useActivity();
  if (phase === 'finished' && activity) return <ActivitySummary />;
  if (phase === 'idle' || phase === 'loading' || !activity)
    return <PrestartPanel onStart={onStart} />;
  return <RecordingPanel />;
}
