import { BulletList } from '@/components/ui/BulletList';
import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { useStrings } from '@/i18n';

import { allowAlwaysLabel } from './screenOffAccess';

interface BackgroundRationaleProps {
  busy: boolean;
  onContinue: () => void;
  onNotNow: () => void;
}

/** Shown once (remembered on the phone), before the first activity, ahead of the system's background-location prompt. */
export function BackgroundRationale({ busy, onContinue, onNotNow }: BackgroundRationaleProps) {
  const t = useStrings();
  const allowLabel = allowAlwaysLabel(t.record);
  return (
    <FormScreen title={t.record.backgroundTitle}>
      <BulletList items={t.record.backgroundPoints(allowLabel)} />
      <Button label={t.common.continue} busy={busy} onPress={onContinue} />
      <Button label={t.common.notNow} variant="secondary" disabled={busy} onPress={onNotNow} />
    </FormScreen>
  );
}
