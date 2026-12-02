import { useEffect } from 'react';

import { startWorkoutSync } from './workoutSync';

/** Quiet watch sync while signed in (mounted with the tabs): on launch and each time the app comes to the front. */
export function useWorkoutAutoSync(): void {
  useEffect(() => startWorkoutSync(), []);
}
