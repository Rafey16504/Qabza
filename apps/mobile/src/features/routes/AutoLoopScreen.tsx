import type { ActivityType } from '@qabza/shared';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { formatDistance } from '@/features/activity/format';
import { formatTotalDistance } from '@/features/history/historyFormat';
import { centerOf } from '@/features/map/circle';
import { currentPosition } from '@/features/map/currentPosition';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { LatLng, MapPlannedRoute, MapViewport } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useTerritories } from '@/features/territory/useTerritories';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { AutoLoopOptions, type LoopStart } from './AutoLoopOptions';
import { defaultTargetM, stepTarget, type LoopCandidate } from './autoLoop';
import { RouteBadge } from './RouteBadge';
import { RouteProjectionCard } from './RouteProjectionCard';
import { toPath } from './routeDraft';
import { SaveRouteForm } from './SaveRouteForm';
import { TargetDistanceStepper } from './TargetDistanceStepper';
import { useAutoLoop, type AutoLoopState } from './useAutoLoop';
import type { ProjectionState } from './useRouteProjection';
import { useSaveRoute } from './useSaveRoute';

function projectionStateOf(state: AutoLoopState, shown: LoopCandidate | null): ProjectionState {
  if (state.status === 'building') return { status: 'loading', last: shown?.projection ?? null };
  if (!shown) return { status: 'empty' };
  return shown.projection ? { status: 'ready', projection: shown.projection } : { status: 'error' };
}

/**
 * Build a loop: pick a target distance (less / more), where it starts and whether to prefer new land, and the app routes
 * a few candidate loops and offers the best one; "New loop" tries other directions. Save names and keeps it.
 */
export function AutoLoopScreen() {
  const styles = useStyles();
  const t = useStrings();
  const { height } = useWindowDimensions();
  const { access } = useLocationAccess();
  const located = access === 'granted';
  const [following, setFollowing] = useState(true);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const { territories } = useTerritories(viewport);
  const [type, setType] = useState<ActivityType>('walk');
  const [targetM, setTargetM] = useState(() => defaultTargetM('walk'));
  const [startChoice, setStartChoice] = useState<LoopStart>('me');
  const start: LoopStart = located ? startChoice : 'mapCentre';
  const [preferNewLand, setPreferNewLand] = useState(true);
  const [noLocation, setNoLocation] = useState(false);
  const loop = useAutoLoop(type);
  const [naming, setNaming] = useState(false);
  const saver = useSaveRoute();

  const { state } = loop;
  const shown = state.status === 'ready' ? state.loop : state.status === 'idle' ? null : state.last;
  const planned = useMemo<MapPlannedRoute[]>(
    () => (shown ? [{ key: 'loop', lines: [shown.line], selected: true }] : []),
    [shown],
  );
  const frameBounds = useMemo(() => (shown ? boundsOf(shown.line) : null), [shown]);
  const startPoint = state.status === 'ready' ? [state.start] : undefined;
  const building = state.status === 'building';

  const build = () => {
    setNoLocation(false);
    const run = (from: LatLng | null) => {
      if (!from) {
        setNoLocation(true);
        return;
      }
      setFollowing(false);
      loop.build(from, targetM, preferNewLand);
    };
    if (start === 'me') void currentPosition().then(run);
    else run(viewport ? centerOf(viewport) : null);
  };

  const changeType = (next: ActivityType) => {
    setType(next);
    setTargetM(defaultTargetM(next));
    loop.reset();
  };

  const errorMessage = noLocation
    ? t.routes.auto.errors.noLocation
    : state.status === 'failed'
      ? t.routes.auto.errors[state.reason]
      : null;
  const distance = shown ? formatDistance(shown.distanceM, t.units) : null;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, styles.screen]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.map}>
        <QabzaMap
          showUserLocation={located}
          following={located && following}
          onFollowingChange={setFollowing}
          frameBounds={frameBounds ?? undefined}
          territories={territories}
          plannedRoutes={planned}
          waypoints={startPoint}
          onViewportChange={setViewport}
        />
      </View>
      <ScrollView
        style={{ maxHeight: height * 0.55 }}
        contentContainerStyle={styles.panel}
        keyboardShouldPersistTaps="handled"
      >
        {naming && shown ? (
          <SaveRouteForm
            suggestedName={t.routes.auto.defaultName(formatTotalDistance(shown.distanceM, t.units))}
            busy={saver.saving}
            error={saver.error}
            onSave={(name) => {
              saver.save({ name, activityType: type, snapped: true, path: toPath(shown.line) });
            }}
            onCancel={() => {
              setNaming(false);
              saver.clearError();
            }}
          />
        ) : (
          <>
            <TargetDistanceStepper
              targetM={targetM}
              onLess={() => {
                setTargetM((m) => stepTarget(m, type, -1));
              }}
              onMore={() => {
                setTargetM((m) => stepTarget(m, type, 1));
              }}
            />
            <Button
              label={shown ? t.routes.auto.newLoop : t.routes.auto.build}
              busy={building}
              disabled={start === 'mapCentre' && !viewport}
              onPress={build}
            />
            <FormError message={errorMessage} />
            {shown && distance && (
              <>
                <View style={styles.statsRow}>
                  <View accessible accessibilityLabel={`${t.routes.distance}: ${distance.spoken}`}>
                    <AppText variant="overline">{t.routes.distance}</AppText>
                    <AppText variant="metric">{`${distance.value} ${distance.unit}`}</AppText>
                  </View>
                  {shown.projection?.loopClosed && <RouteBadge label={t.routes.loopClosed} />}
                </View>
                <RouteProjectionCard
                  state={projectionStateOf(state, shown)}
                  failedMessage={t.routes.auto.projectionFailed}
                />
                <Button
                  label={t.routes.save}
                  variant="secondary"
                  disabled={building}
                  onPress={() => {
                    setNaming(true);
                  }}
                />
              </>
            )}
            <AutoLoopOptions
              type={type}
              onTypeChange={changeType}
              start={start}
              onStartChange={setStartChoice}
              canStartNearMe={located}
              preferNewLand={preferNewLand}
              onPreferNewLandChange={setPreferNewLand}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { backgroundColor: colors.background },
    map: { flex: 1, minHeight: 240 },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    panel: {
      gap: spacing.lg,
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
      backgroundColor: colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
  }),
);
