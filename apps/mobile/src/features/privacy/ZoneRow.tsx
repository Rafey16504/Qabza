import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { formatZoneRadius } from './zoneFormat';

interface ZoneRowProps {
  name: string;
  radiusM: number;
  busy: boolean;
  disabled: boolean;
  onRemove: () => void;
}

export function ZoneRow({ name, radiusM, busy, disabled, onRemove }: ZoneRowProps) {
  const t = useStrings();
  return (
    <Card style={styles.row}>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {name}
        </AppText>
        <AppText variant="label">{t.privacy.radius(formatZoneRadius(radiusM, t.units))}</AppText>
      </View>
      <Button
        label={t.common.remove}
        variant="secondary"
        accessibilityHint={t.privacy.removeHint(name)}
        busy={busy}
        disabled={disabled}
        onPress={onRemove}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
