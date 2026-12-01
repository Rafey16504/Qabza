import { AppText } from '@/components/ui/AppText';
import { BulletList } from '@/components/ui/BulletList';
import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { useStrings } from '@/i18n';

interface LocationRationaleProps {
  /** 'blocked' means the system won't prompt again, so the only way on is the settings app. */
  blocked: boolean;
  onAllow: () => void;
  onOpenSettings: () => void;
  onNotNow: () => void;
}

export function LocationRationale({
  blocked,
  onAllow,
  onOpenSettings,
  onNotNow,
}: LocationRationaleProps) {
  const t = useStrings();
  return (
    <FormScreen title={t.map.rationaleTitle}>
      <BulletList items={t.map.rationalePoints} />
      {blocked ? (
        <>
          <AppText>{t.map.rationaleBlocked}</AppText>
          <Button label={t.map.openSettings} onPress={onOpenSettings} />
        </>
      ) : (
        <Button label={t.map.allowLocation} onPress={onAllow} />
      )}
      <Button label={t.common.notNow} variant="secondary" onPress={onNotNow} />
    </FormScreen>
  );
}
