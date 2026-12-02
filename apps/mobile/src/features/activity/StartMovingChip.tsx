import { StatusChip } from '@/components/ui/StatusChip';
import { useStrings } from '@/i18n';

/** Glanceable nudge while recording without moving: a marigold chip under the recorder's top bar. */
export function StartMovingChip() {
  const t = useStrings();
  return (
    <StatusChip
      tone="secondary"
      icon={{ ios: 'figure.walk.motion', android: 'directions_walk' }}
      label={t.record.startMoving}
    />
  );
}
