import { useFocusEffect, useRouter, useTheme } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useAuth } from '@/features/auth/authContext';

import { ActivityRow } from './ActivityRow';
import { ProfileStats } from './ProfileStats';
import { useActivityHistory } from './useActivityHistory';
import { useProfileStats } from './useProfileStats';

/** Profile tab: name, totals, and the player's activities newest first (paged, pull to refresh). */
export function ProfileScreen() {
  const { colors } = useTheme();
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

  const text = { color: colors.text };
  const failedMessage =
    history.failed || statsFailed ? "Couldn't load everything. Pull down to try again." : null;

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      data={history.activities}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ActivityRow activity={item} nowMs={history.loadedAtMs} />}
      onEndReached={history.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={history.refreshing}
          onRefresh={() => {
            refresh(true);
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          {profile?.displayName ? (
            <Text selectable accessibilityRole="header" style={[styles.name, text]}>
              {profile.displayName}
            </Text>
          ) : null}
          <ProfileStats stats={stats} />
          <FormError message={failedMessage} />
          <Text accessibilityRole="header" style={[styles.section, text]}>
            Activities
          </Text>
        </View>
      }
      ListEmptyComponent={
        history.loading ? (
          <ActivityIndicator accessibilityLabel="Loading activities" style={styles.spinner} />
        ) : history.failed ? undefined : (
          <View style={styles.empty}>
            <Text style={[styles.emptyText, text]}>
              No activities yet. Record a walk, run or ride and the ground you cover becomes yours.
            </Text>
            <Button
              label="Record an activity"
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
          <ActivityIndicator accessibilityLabel="Loading more activities" style={styles.spinner} />
        ) : history.failed && history.activities.length > 0 && !history.done ? (
          <Button label="Load more" variant="secondary" onPress={history.loadMore} />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 16, paddingBottom: 32 },
  header: { gap: 16 },
  name: { fontSize: 28, fontWeight: '700' },
  section: { fontSize: 20, fontWeight: '700', paddingTop: 8 },
  spinner: { paddingVertical: 24 },
  empty: { gap: 16, paddingVertical: 8 },
  emptyText: { fontSize: 17, lineHeight: 24 },
});
