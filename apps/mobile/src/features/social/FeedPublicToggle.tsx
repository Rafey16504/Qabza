import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { FormError } from '@/components/ui/FormError';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

import { fetchFeedPublic, setFeedPublic } from './feedApi';

/** Account → Privacy and data: whether the player's activities show under Everyone in the feed (off until chosen). */
export function FeedPublicToggle() {
  const t = useStrings();
  const p = t.privacy;
  const [value, setValue] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    fetchFeedPublic(supabase).then(
      (next) => {
        if (current) setValue(next);
      },
      (caught: unknown) => {
        logCode('Feed setting fetch failed', caught);
        if (current) setError(p.feedLoadFailed);
      },
    );
    return () => {
      current = false;
    };
  }, [p.feedLoadFailed]);

  const change = (next: boolean) => {
    const before = value;
    setValue(next);
    setSaving(true);
    setError(null);
    setFeedPublic(supabase, next).then(
      () => {
        setSaving(false);
      },
      (caught: unknown) => {
        logCode('Feed setting save failed', caught);
        setValue(before);
        setSaving(false);
        setError(p.feedSaveFailed);
      },
    );
  };

  return (
    <View style={styles.section}>
      <AppText variant="title" accessibilityRole="header">
        {p.feedTitle}
      </AppText>
      <ToggleRow
        label={p.feedPublic}
        body={p.feedPublicBody}
        value={value ?? false}
        disabled={value === null || saving}
        onChange={change}
      />
      <FormError message={error} />
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.lg, marginTop: spacing.lg } });
