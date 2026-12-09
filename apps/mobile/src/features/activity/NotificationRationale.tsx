import { BulletList } from '@/components/ui/BulletList';
import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { useStrings } from '@/i18n';

interface NotificationRationaleProps {
  busy: boolean;
  onContinue: () => void;
  onNotNow: () => void;
}

/**
 * Android only, shown once ahead of the system's notification prompt: without it, Android 13+ hides the
 * "recording" notification from the shade and the lock screen. Saying no never stops recording.
 */
export function NotificationRationale({ busy, onContinue, onNotNow }: NotificationRationaleProps) {
  const t = useStrings();
  return (
    <FormScreen title={t.record.notificationsTitle}>
      <BulletList items={t.record.notificationsPoints} />
      <Button label={t.common.continue} busy={busy} onPress={onContinue} />
      <Button label={t.common.notNow} variant="secondary" disabled={busy} onPress={onNotNow} />
    </FormScreen>
  );
}
