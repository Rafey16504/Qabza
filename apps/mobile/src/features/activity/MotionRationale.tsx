import { BulletList } from '@/components/ui/BulletList';
import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { useStrings } from '@/i18n';

interface MotionRationaleProps {
  busy: boolean;
  onContinue: () => void;
  onNotNow: () => void;
}

/**
 * Shown once, before the first activity, ahead of the system's motion prompt (Android "Physical activity", iOS
 * Motion & Fitness). Saying no changes nothing about recording.
 */
export function MotionRationale({ busy, onContinue, onNotNow }: MotionRationaleProps) {
  const t = useStrings();
  return (
    <FormScreen title={t.record.motionTitle}>
      <BulletList items={t.record.motionPoints} />
      <Button label={t.common.continue} busy={busy} onPress={onContinue} />
      <Button label={t.common.notNow} variant="secondary" disabled={busy} onPress={onNotNow} />
    </FormScreen>
  );
}
