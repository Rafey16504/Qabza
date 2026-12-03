import { Linking, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormError } from '@/components/ui/FormError';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { useSaveToHealth } from './useSaveToHealth';

/** iOS: save finished Qabza recordings (with their routes) to Apple Health. Off until the player turns it on. */
export function SaveToHealthCard() {
  const styles = useStyles();
  const t = useStrings();
  const health = useSaveToHealth();
  if (!health.available) return null;
  const copy = t.sync.saveToHealth;

  return (
    <Card style={styles.card}>
      <ToggleRow
        label={copy.label}
        body={copy.body}
        value={health.on}
        disabled={health.busy}
        onChange={health.setOn}
      />
      {health.notAllowed ? (
        <>
          <FormError message={copy.notAllowed} />
          <Button
            label={t.sync.stores.healthkit.openSettings}
            variant="secondary"
            onPress={() => {
              void Linking.openURL('x-apple-health://');
            }}
          />
        </>
      ) : null}
      <AppText style={styles.muted}>{copy.note}</AppText>
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { gap: spacing.md },
    muted: { color: colors.textMuted },
  }),
);
