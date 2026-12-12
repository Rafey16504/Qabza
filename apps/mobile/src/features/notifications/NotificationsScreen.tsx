import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { NotificationRow } from './NotificationRow';
import { useNotificationList } from './useNotifications';

/** The bell's list: newest first, older pages on request; opening it marks what's shown as read. */
export function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const n = t.notifications;
  const { items, done, failed, loadingMore, refresh, loadMore } = useNotificationList();
  const [nowMs] = useState(() => Date.now());

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={items ?? []}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <NotificationRow item={item} nowMs={nowMs} />}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={false}
          onRefresh={refresh}
        />
      }
      ListHeaderComponent={
        <LoadProblem
          failed={failed}
          message={n.loadFailed}
          onRetry={() => {
            refresh();
          }}
        />
      }
      ListEmptyComponent={
        items === null ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel={n.title}
            animating={!failed}
          />
        ) : (
          <View style={styles.empty}>
            <AppText>{n.empty}</AppText>
            <Button
              label={n.settingsLink}
              variant="secondary"
              onPress={() => {
                router.push('/notifications/settings');
              }}
            />
          </View>
        )
      }
      ListFooterComponent={
        items !== null && items.length > 0 && !done ? (
          <Button label={n.showOlder} variant="secondary" busy={loadingMore} onPress={loadMore} />
        ) : undefined
      }
    />
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.md, padding: spacing.lg, paddingBottom: spacing.xxl },
    empty: { gap: spacing.lg },
  }),
);
