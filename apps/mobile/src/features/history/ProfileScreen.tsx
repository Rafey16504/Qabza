import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useAuth } from '@/features/auth/authContext';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ActivityRow } from './ActivityRow';
import { ProfileStats } from './ProfileStats';
import { useActivityHistory } from './useActivityHistory';
import { useProfileStats } from './useProfileStats';

/** Profile tab: name, totals, and the player's activities newest first (paged, pull to refresh). */
export function ProfileScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const router = useRouter();
  const { profile } = useAuth();
  const history = useActivityHistory();
  const { stats, failed: statsFailed, refresh: refreshStats } = useProfileStats();
  const { refresh: refreshHistory } = history;

  const refresh = useCallback(
    (pulled = false) => {
      refreshHistory(pulled);
      refreshStats();
    },
    [refreshHistory, refreshStats],
  );
  // Coming back from recording or a detail screen shows new activities and the area they captured.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const failedMessage = history.failed || statsFailed ? t.profile.loadFailed : null;

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={history.activities}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ActivityRow activity={item} nowMs={history.loadedAtMs} />}
      onEndReached={history.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={history.refreshing}
          onRefresh={() => {
            refresh(true);
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          {profile?.displayName ? (
            <AppText selectable variant="display" accessibilityRole="header">
              {profile.displayName}
            </AppText>
          ) : null}
          <ProfileStats stats={stats} />
          <FormError message={failedMessage} />
          <AppText variant="heading" accessibilityRole="header" style={styles.section}>
            {t.profile.activities}
          </AppText>
        </View>
      }
      ListEmptyComponent={
        history.loading ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel={t.profile.loadingActivities}
            style={styles.spinner}
          />
        ) : history.failed ? undefined : (
          <View style={styles.empty}>
            <AppText style={styles.emptyText}>{t.profile.empty}</AppText>
            <Button
              label={t.profile.recordCta}
              variant="secondary"
              onPress={() => {
                router.navigate('/record');
              }}
            />
          </View>
        )
      }
      ListFooterComponent={
        history.loadingMore ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel={t.profile.loadingMore}
            style={styles.spinner}
          />
        ) : history.failed && history.activities.length > 0 && !history.done ? (
          <Button label={t.profile.loadMore} variant="secondary" onPress={history.loadMore} />
        ) : undefined
      }
    />
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.md, padding: spacing.lg, paddingBottom: spacing.xxl },
    header: { gap: spacing.lg },
    section: { paddingTop: spacing.sm },
    spinner: { paddingVertical: spacing.xl },
    empty: { gap: spacing.lg, paddingVertical: spacing.sm },
    emptyText: { color: colors.textMuted },
  }),
);
