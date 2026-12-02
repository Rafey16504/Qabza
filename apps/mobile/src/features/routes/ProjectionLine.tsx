import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';

import { shownProjection } from './projectionSummary';
import type { ProjectionState } from './useRouteProjection';

/**
 * Under the top bar's capture total: how it splits into new, taken and already yours, or why there's no number.
 * Announced politely, so a new answer is heard without looking.
 */
export function ProjectionLine({
  state,
  failedMessage,
}: {
  state: ProjectionState;
  /** Said when the projection failed (default: the drawing screen's "keep drawing" hint). */
  failedMessage?: string;
}) {
  const t = useStrings();
  const shown = shownProjection(state);
  const text =
    state.status === 'error'
      ? (failedMessage ?? t.routes.projection.failed)
      : shown
        ? t.routes.projectionLine(
            formatArea(shown.newM2, t.units),
            formatArea(shown.takenM2, t.units),
            formatArea(shown.mineM2, t.units),
          )
        : null;
  if (text === null) return null;
  return (
    <AppText variant="label" accessibilityLiveRegion="polite">
      {text}
    </AppText>
  );
}
