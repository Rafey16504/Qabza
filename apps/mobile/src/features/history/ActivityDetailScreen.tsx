import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { MapViewport } from '@/features/map/types';
import { useTerritories } from '@/features/territory/useTerritories';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ActivityDetailStats } from './ActivityDetailStats';
import { ActivityFlagNotice } from './ActivityFlagNotice';
import type { ActivityDetail } from './historyApi';
import { activityTypeLabel, formatActivityDate } from './historyFormat';
import { useActivityDetail } from './useActivityDetail';

/** One activity: the route over today's territory, then its numbers and what capture made of it. */
export function ActivityDetailScreen({ activityId }: { activityId: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { state, retry } = useActivityDetail(activityId);

  if (state.status === 'ready') return <ActivityDetailContent activity={state.activity} />;
  return (
    <View style={[styles.center, styles.screen]}>
      <Stack.Screen options={{ title: 'Activity' }} />
      {state.status === 'loading' ? (
        <ActivityIndicator color={colors.accent} accessibilityLabel="Loading the activity" />
      ) : state.status === 'missing' ? (
        <AppText style={styles.message}>This activity isn&apos;t available.</AppText>
      ) : (
        <>
          <FormError message="Couldn't load this activity." />
          <Button label="Try again" variant="secondary" onPress={retry} />
        </>
      )}
    </View>
  );
}

function ActivityDetailContent({ activity }: { activity: ActivityDetail }) {
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [openedAtMs] = useState(() => Date.now());
  const { territories } = useTerritories(viewport);
  const fitBounds = useMemo(() => boundsOf(activity.segments.flat()), [activity.segments]);
  const title = activityTypeLabel(activity.type);

  return (
    <View style={[styles.flex, styles.screen]}>
      <Stack.Screen options={{ title }} />
      <View style={{ height: Math.max(240, height * 0.42) }}>
        {fitBounds ? (
          <QabzaMap
            showUserLocation={false}
            following={false}
            trail={activity.segments}
            fitBounds={fitBounds}
            territories={territories}
            onViewportChange={setViewport}
          />
        ) : (
          <View style={[styles.center, styles.noRoute]}>
            <AppText style={styles.message}>
              {activity.flags.includes('mock_location') && activity.distanceM === 0
                ? 'No route is stored for this activity: every location came from a mock-location app.'
                : 'No route is stored for this activity: it was all inside your privacy zones.'}
            </AppText>
          </View>
        )}
      </View>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <AppText selectable variant="label">
          {formatActivityDate(activity.startedAtMs, openedAtMs)}
        </AppText>
        <ActivityFlagNotice flags={activity.flags} />
        <ActivityDetailStats activity={activity} />
        <AppText variant="caption">
          The map shows territory as it is now; the numbers are what this activity did when it was
          captured.
        </AppText>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { backgroundColor: colors.background },
    noRoute: { backgroundColor: colors.surface },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
      padding: spacing.xl,
    },
    message: { textAlign: 'center' },
    content: { gap: spacing.lg, padding: spacing.lg, paddingBottom: spacing.xxl },
  }),
);
