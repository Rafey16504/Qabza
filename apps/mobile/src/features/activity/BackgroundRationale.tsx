import { BulletList } from '@/components/ui/BulletList';
import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { useStrings } from '@/i18n';

interface BackgroundRationaleProps {
  busy: boolean;
  onContinue: () => void;
  onNotNow: () => void;
}

/** Shown once, before the first activity, ahead of the system's background-location prompt. */
export function BackgroundRationale({ busy, onContinue, onNotNow }: BackgroundRationaleProps) {
  const t = useStrings();
  // The system dialog's own button name, which the player is about to see.
  const allowLabel =
    process.env.EXPO_OS === 'ios' ? t.record.allowAlwaysIos : t.record.allowAlwaysAndroid;
  return (
    <FormScreen title={t.record.backgroundTitle}>
      <BulletList items={t.record.backgroundPoints(allowLabel)} />
      <Button label={t.common.continue} busy={busy} onPress={onContinue} />
      <Button label={t.common.notNow} variant="secondary" disabled={busy} onPress={onNotNow} />
    </FormScreen>
  );
}
