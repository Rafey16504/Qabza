import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { RenameField } from '@/components/ui/RenameField';
import { closingLinks } from '@/features/activity/closingLinks';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { MapViewport } from '@/features/map/types';
import { useTerritories } from '@/features/territory/useTerritories';
import { useStrings } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ActivityDetailStats } from './ActivityDetailStats';
import { ActivityFlagNotice } from './ActivityFlagNotice';
import { renameActivity, type ActivityDetail } from './historyApi';
import { formatActivityDate } from './historyFormat';
import { useActivityDetail } from './useActivityDetail';

/** One activity: the route over today's territory, then its numbers and what capture made of it. */
export function ActivityDetailScreen({ activityId }: { activityId: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const { state, retry } = useActivityDetail(activityId);

  if (state.status === 'ready') return <ActivityDetailContent activity={state.activity} />;
  return (
    <View style={[styles.center, styles.screen]}>
      <Stack.Screen options={{ title: t.profile.activityTitle }} />
      {state.status === 'loading' ? (
        <ActivityIndicator color={colors.accent} accessibilityLabel={t.detail.loading} />
      ) : state.status === 'missing' ? (
        <AppText style={styles.message}>{t.detail.missing}</AppText>
      ) : (
        <>
          <FormError message={t.detail.loadFailed} />
          <Button label={t.common.tryAgain} variant="secondary" onPress={retry} />
        </>
      )}
    </View>
  );
}

function ActivityDetailContent({ activity }: { activity: ActivityDetail }) {
  const styles = useStyles();
  const t = useStrings();
  const { height } = useWindowDimensions();
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [openedAtMs] = useState(() => Date.now());
  const { territories } = useTerritories(viewport);
  const fitBounds = useMemo(() => boundsOf(activity.segments.flat()), [activity.segments]);
  const links = useMemo(() => closingLinks(activity.segments), [activity.segments]);
  const [name, setName] = useState(activity.name);
  const title = name ?? t.activityTypes.label[activity.type];
  const noRoute =
    activity.distanceM === 0 && activity.flags.includes('phone_vehicle')
      ? t.detail.noRouteVehicle
      : activity.distanceM === 0 && activity.flags.includes('mock_location')
        ? t.detail.noRouteMocked
        : t.detail.noRouteZones;

  return (
    <View style={[styles.flex, styles.screen]}>
      <Stack.Screen options={{ title }} />
      <View style={{ height: Math.max(240, height * 0.42) }}>
        {fitBounds ? (
          <QabzaMap
            showUserLocation={false}
            following={false}
            trail={activity.segments}
            trailLinks={links}
            fitBounds={fitBounds}
            territories={territories}
            onViewportChange={setViewport}
          />
        ) : (
          <View style={[styles.center, styles.noRoute]}>
            <AppText style={styles.message}>{noRoute}</AppText>
          </View>
        )}
      </View>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <AppText selectable variant="label">
          {formatActivityDate(activity.startedAtMs, openedAtMs, t.dates)}
        </AppText>
        <RenameField
          name={title}
          onSave={(next) => renameActivity(supabase, activity.id, next)}
          onRenamed={setName}
        />
        {activity.note !== null && (
          <View accessible style={styles.note}>
            <AppText variant="overline">{t.detail.note}</AppText>
            <AppText selectable>{activity.note}</AppText>
          </View>
        )}
        <ActivityFlagNotice flags={activity.flags} />
        <ActivityDetailStats activity={activity} />
        <AppText variant="caption">{t.detail.mapNote}</AppText>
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
    note: { gap: spacing.xs },
  }),
);
