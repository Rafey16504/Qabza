import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactElement } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { FormError } from '@/components/ui/FormError';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ProfileStats } from './ProfileStats';
import { useProfileStats } from './useProfileStats';

/** Profile → Progress: the player's totals for now (levels, challenges and bests come in step 23). */
export function ProgressSegment({ header }: { header: ReactElement }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const { stats, failed, refresh } = useProfileStats();

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={false}
          onRefresh={refresh}
        />
      }
    >
      {header}
      <ProfileStats stats={stats} />
      <FormError message={failed ? t.profile.loadFailed : null} />
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.lg, padding: spacing.lg, paddingBottom: spacing.xxl },
  }),
);
