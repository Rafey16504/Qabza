import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { TextField } from '@/components/ui/TextField';
import { useTabBarInset } from '@/features/navigation/useTabBarInset';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import {
  feedPeriods,
  feedQueryMaxLength,
  feedScopes,
  type FeedPeriod,
  type FeedScope,
} from './feedApi';
import { FeedRow } from './FeedRow';
import { useAvatarUrls } from './useAvatarUrls';
import { useFeed } from './useFeed';

/** Social → Feed: finished activities of friends (or everyone who shares), by period and searchable, newest first. */
export function FeedSegment() {
  const { colors } = useTheme();
  const styles = useStyles();
  const tabBarInset = useTabBarInset();
  const t = useStrings();
  const f = t.feed;
  const [scope, setScope] = useState<FeedScope>('friends');
  const [period, setPeriod] = useState<FeedPeriod>('week');
  const [query, setQuery] = useState('');
  const feed = useFeed(scope, period, query);
  const urls = useAvatarUrls(feed.entries.map((entry) => entry.avatarPath));
  const searching = feed.settledQuery !== '';

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.xxl }]}
      data={feed.entries}
      keyExtractor={(entry) => entry.key}
      renderItem={({ item }) => (
        <FeedRow
          entry={item}
          uri={item.avatarPath ? urls[item.avatarPath] : undefined}
          nowMs={feed.loadedAtMs}
        />
      )}
      onEndReached={feed.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={feed.refreshing}
          onRefresh={() => {
            feed.pullToRefresh();
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <ChipGroup
            label={f.scopeLabel}
            options={feedScopes.map((value) => ({ value, label: f.scopes[value] }))}
            value={scope}
            onChange={setScope}
          />
          {scope === 'everyone' ? <AppText variant="caption">{f.everyoneHint}</AppText> : null}
          <TextField
            label={f.searchLabel}
            value={query}
            onChangeText={setQuery}
            maxLength={feedQueryMaxLength}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          <ChipGroup
            label={f.periodLabel}
            options={feedPeriods.map((value) => ({ value, label: f.periods[value] }))}
            value={period}
            onChange={setPeriod}
          />
          <LoadProblem
            failed={feed.failed}
            message={f.loadFailed}
            onRetry={() => {
              feed.pullToRefresh();
            }}
          />
        </View>
      }
      ListEmptyComponent={
        feed.loading ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel={f.loading}
            style={styles.spinner}
          />
        ) : feed.failed ? undefined : (
          <AppText accessibilityLiveRegion="polite" style={styles.empty}>
            {searching ? f.noMatches : scope === 'friends' ? f.emptyFriends : f.emptyEveryone}
          </AppText>
        )
      }
      ListFooterComponent={
        feed.loadingMore ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel={f.loadingMore}
            style={styles.spinner}
          />
        ) : feed.failed && feed.entries.length > 0 && !feed.done ? (
          <Button label={f.loadMore} variant="secondary" onPress={feed.loadMore} />
        ) : undefined
      }
    />
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.md, padding: spacing.lg },
    header: { gap: spacing.lg, paddingBottom: spacing.sm },
    spinner: { paddingVertical: spacing.xl },
    empty: { color: colors.textMuted, paddingVertical: spacing.sm },
  }),
);
