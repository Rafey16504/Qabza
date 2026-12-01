import { Stack, useTheme } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { MapViewport } from '@/features/map/types';
import { useTerritories } from '@/features/territory/useTerritories';

import { ActivityDetailStats } from './ActivityDetailStats';
import { ActivityFlagNotice } from './ActivityFlagNotice';
import type { ActivityDetail } from './historyApi';
import { activityTypeLabel, formatActivityDate } from './historyFormat';
import { useActivityDetail } from './useActivityDetail';

/** One activity: the route over today's territory, then its numbers and what capture made of it. */
export function ActivityDetailScreen({ activityId }: { activityId: string }) {
  const { colors } = useTheme();
  const { state, retry } = useActivityDetail(activityId);
  const text = { color: colors.text };

  if (state.status === 'ready') return <ActivityDetailContent activity={state.activity} />;
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: 'Activity' }} />
      {state.status === 'loading' ? (
        <ActivityIndicator accessibilityLabel="Loading the activity" />
      ) : state.status === 'missing' ? (
        <Text style={[styles.message, text]}>This activity isn&apos;t available.</Text>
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
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [openedAtMs] = useState(() => Date.now());
  const { territories } = useTerritories(viewport);
  const fitBounds = useMemo(() => boundsOf(activity.segments.flat()), [activity.segments]);
  const title = activityTypeLabel(activity.type);
  const text = { color: colors.text };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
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
          <View style={[styles.center, { backgroundColor: colors.card }]}>
            <Text style={[styles.message, text]}>
              {activity.flags.includes('mock_location') && activity.distanceM === 0
                ? 'No route is stored for this activity: every location came from a mock-location app.'
                : 'No route is stored for this activity: it was all inside your privacy zones.'}
            </Text>
          </View>
        )}
      </View>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text selectable style={[styles.date, text]}>
          {formatActivityDate(activity.startedAtMs, openedAtMs)}
        </Text>
        <ActivityFlagNotice flags={activity.flags} />
        <ActivityDetailStats activity={activity} />
        <Text style={[styles.note, text]}>
          The map shows territory as it is now; the numbers are what this activity did when it was
          captured.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  message: { fontSize: 17, textAlign: 'center' },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
  date: { fontSize: 17, opacity: 0.75 },
  note: { fontSize: 14, lineHeight: 20, opacity: 0.75 },
});
