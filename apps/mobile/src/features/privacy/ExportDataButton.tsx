import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

import { exportMyData, privacyErrorMessage } from './privacyApi';
import { shareExport } from './shareExport';

/** Downloads everything stored about the player and opens the share sheet to save it. */
export function ExportDataButton() {
  const t = useStrings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    setBusy(true);
    try {
      await shareExport(await exportMyData(supabase), t.privacy.exportDialog);
    } catch (caught) {
      logCode('Data export failed', caught);
      setError(privacyErrorMessage(caught, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.group}>
      <FormError message={error} />
      <Button
        label={t.privacy.export}
        variant="secondary"
        accessibilityHint={t.privacy.exportHint}
        busy={busy}
        disabled={busy}
        onPress={() => void run()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
});
