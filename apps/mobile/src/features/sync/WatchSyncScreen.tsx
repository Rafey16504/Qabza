import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { BulletList } from '@/components/ui/BulletList';
import { useStrings } from '@/i18n';
import { useRemote } from '@/lib/useRemote';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { makeStyles, spacing } from '@/theme';

import { SaveToHealthCard } from './SaveToHealthCard';
import { fetchImportApps } from './syncApi';
import { useWorkoutSync } from './useWorkoutSync';
import { WorkoutSourceCard } from './WorkoutSourceCard';

const logAppsError = (error: unknown) => {
  logCode('Import apps fetch failed', error);
};

/** Account → Watches and apps: what gets imported, and this phone's health store (Health Connect / Apple Health). */
export function WatchSyncScreen() {
  const styles = useStyles();
  const t = useStrings();
  const sync = useWorkoutSync();
  const source = sync.sourceId;
  const apps = useRemote(
    useCallback(async () => (source ? fetchImportApps(supabase, source) : []), [source]),
    logAppsError,
  );
  const names = apps.data?.map((app) => app.name).join(', ');
  if (!source) return null;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <AppText>{t.sync.stores[source].intro}</AppText>
      <View style={styles.rules}>
        <AppText variant="overline" accessibilityRole="header">
          {t.sync.rulesTitle}
        </AppText>
        <BulletList
          items={[
            t.sync.newOnly,
            names ? t.sync.apps(names) : t.sync.appsLoading,
            t.sync.overlap,
            t.sync.counts,
          ]}
        />
      </View>
      <WorkoutSourceCard sync={sync} source={source} />
      <SaveToHealthCard />
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.xl, padding: spacing.xl, paddingBottom: spacing.xxl },
    rules: { gap: spacing.md },
  }),
);
