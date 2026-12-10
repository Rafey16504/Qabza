import type { ActivityType } from '@qabza/shared';
import type { ReactNode } from 'react';

import { useActivity } from './activityContext';
import { ActivitySummary } from './ActivitySummary';
import { PrestartPanel } from './PrestartPanel';
import { RecordingPanel } from './RecordingPanel';

interface ActivityControlsProps {
  /** Start goes through the screen, which may need to ask for permission first. */
  onStart: (type: ActivityType) => void;
  /** Shown over Start before recording (recording access short). */
  prestartNotice?: ReactNode;
}

/** The bottom panel of the Record tab, per recorder phase (the save screen replaces the whole tab). */
export function ActivityControls({ onStart, prestartNotice }: ActivityControlsProps) {
  const { phase, activity } = useActivity();
  if (phase === 'finished' && activity) return <ActivitySummary />;
  if (phase === 'idle' || phase === 'loading' || !activity)
    return <PrestartPanel onStart={onStart} notice={prestartNotice} />;
  return <RecordingPanel />;
}
