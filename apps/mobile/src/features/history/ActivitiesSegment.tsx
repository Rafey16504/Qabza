import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { useStrings } from '@/i18n';
import { useTabBarInset } from '@/features/navigation/useTabBarInset';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ActivityFilters, emptyFilterInput, type ActivityFilterInput } from './ActivityFilters';
import { ActivityRow } from './ActivityRow';
import { useActivityFilter } from './useActivityFilter';
import { useActivityHistory } from './useActivityHistory';

/** Profile → Activities: search and filter the player's activities (on the server), newest first, paged. */
export function ActivitiesSegment({ header }: { header?: ReactElement }) {
  const tabBarInset = useTabBarInset();
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const router = useRouter();
  const [input, setInput] = useState<ActivityFilterInput>(emptyFilterInput);
  const filter = useActivityFilter(input);
  const history = useActivityHistory(filter);
  const { refresh } = history;
  const filtered = filter.search !== '' || filter.type !== null || filter.startedFromMs !== null;

  // Coming back from recording or a detail screen shows new activities, new names and the area they captured.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.xxl }]}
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
          {header}
          <ActivityFilters value={input} onChange={setInput} />
          <LoadProblem
            failed={history.failed}
            message={t.profile.loadFailed}
            onRetry={() => {
              refresh();
            }}
            showingSaved={history.activities.length > 0}
          />
        </View>
      }
      ListEmptyComponent={
        history.loading ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel={t.profile.loadingActivities}
            style={styles.spinner}
          />
        ) : history.failed ? undefined : filtered ? (
          <View style={styles.empty}>
            <AppText accessibilityLiveRegion="polite" style={styles.emptyText}>
              {t.activityFilter.noMatches}
            </AppText>
            <Button
              label={t.activityFilter.clear}
              variant="secondary"
              onPress={() => {
                setInput(emptyFilterInput);
              }}
            />
          </View>
        ) : (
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
        ) : history.failed &&
          !history.showingSaved &&
          history.activities.length > 0 &&
          !history.done ? (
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
    header: { gap: spacing.lg, paddingBottom: spacing.sm },
    spinner: { paddingVertical: spacing.xl },
    empty: { gap: spacing.lg, paddingVertical: spacing.sm },
    emptyText: { color: colors.textMuted },
  }),
);
