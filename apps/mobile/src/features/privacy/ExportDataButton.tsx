import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

import { exportMyData, privacyErrorMessage } from './privacyApi';
import { shareExport } from './shareExport';

/** Downloads everything stored about the player and opens the share sheet to save it. */
export function ExportDataButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    setBusy(true);
    try {
      await shareExport(await exportMyData(supabase));
    } catch (caught) {
      logCode('Data export failed', caught);
      setError(privacyErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.group}>
      <FormError message={error} />
      <Button
        label="Export my data"
        variant="secondary"
        accessibilityHint="Saves a file with everything Qabza stores about you."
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
