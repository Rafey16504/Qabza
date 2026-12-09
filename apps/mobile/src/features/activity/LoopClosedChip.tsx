import { StatusChip } from '@/components/ui/StatusChip';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';

/** A loop just closed: a marigold chip with its estimated area under the recorder's top bar (fades only). */
export function LoopClosedChip({ areaM2 }: { areaM2: number }) {
  const t = useStrings();
  return (
    <StatusChip
      tone="secondary"
      icon={{ ios: 'checkmark.circle', android: 'check_circle' }}
      label={t.record.loopClosed(formatArea(areaM2, t.units))}
    />
  );
}
