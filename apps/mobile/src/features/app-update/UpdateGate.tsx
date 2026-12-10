import type { ReactNode } from 'react';

import { UpdateRequiredScreen } from './UpdateRequiredScreen';
import { useUpdateGate } from './useUpdateGate';

/**
 * Step 56: an out-of-date build shows only the "Update Qabza" screen; nothing under it is mounted, so nothing else
 * is reachable. A recording in progress keeps the app until it's saved or discarded.
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const gate = useUpdateGate();
  // The remembered minimum is still being read (a few ms): the splash stays up.
  if (gate === null) return null;
  if (gate.kind === 'blocked') return <UpdateRequiredScreen storeUrl={gate.storeUrl} />;
  return children;
}
