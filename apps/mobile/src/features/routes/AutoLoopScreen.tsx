import type { ActivityType } from '@qabza/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { Icon } from '@/components/ui/Icon';
import { InlineToggle } from '@/components/ui/InlineToggle';
import { PressableScale } from '@/components/ui/PressableScale';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatTotalDistance } from '@/features/history/historyFormat';
import { centerOf } from '@/features/map/circle';
import { currentPosition } from '@/features/map/currentPosition';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { LatLng, MapPlannedRoute, MapViewport } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useTerritories } from '@/features/territory/useTerritories';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { defaultTargetM, stepTarget, type LoopCandidate } from './autoLoop';
import { PlanningLayout } from './PlanningLayout';
import { claimM2 } from './projectionSummary';
import { ProjectionLine } from './ProjectionLine';
import { toPath } from './routeDraft';
import { RouteStatsBar } from './RouteStatsBar';
import { RouteTypePicker } from './RouteTypePicker';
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
  const { colors } = useTheme();
  const t = useStrings();
  const { access } = useLocationAccess();
  const located = access === 'granted';
  const [following, setFollowing] = useState(true);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const { territories } = useTerritories(viewport);
  const [type, setType] = useState<ActivityType>('walk');
  const [targetM, setTargetM] = useState(() => defaultTargetM('walk'));
  const [startNearMe, setStartNearMe] = useState(true);
  const fromMe = located && startNearMe;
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
  const projection = projectionStateOf(state, shown);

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
    if (fromMe) void currentPosition().then(run);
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
  const canBuild = fromMe || viewport !== null;

  const status = building ? (
    <StatusChip busy label={t.routes.projection.loading} />
  ) : shown?.projection?.loopClosed ? (
    <StatusChip
      tone="secondary"
      icon={{ ios: 'arrow.triangle.2.circlepath', android: 'all_inclusive' }}
      label={t.routes.loopClosed}
    />
  ) : undefined;

  return (
    <PlanningLayout
      renderMap={(insets) => (
        <QabzaMap
          showUserLocation={located}
          following={located && following}
          onFollowingChange={setFollowing}
          topInset={insets.top}
          bottomInset={insets.bottom}
          frameBounds={frameBounds ?? undefined}
          territories={territories}
          plannedRoutes={planned}
          waypoints={startPoint}
          onViewportChange={setViewport}
        />
      )}
      bar={
        <RouteStatsBar
          distanceM={shown?.distanceM ?? 0}
          captureM2={claimM2(shown?.projection ?? null)}
          captureBusy={building}
          onBack={() => {
            router.back();
          }}
          onHelp={() => {
            Alert.alert(t.routes.help, t.routes.autoHelp);
          }}
        />
      }
      status={status}
      overMap={
        shown && !naming ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t.routes.auto.newLoop}
            accessibilityState={{ disabled: building || !canBuild }}
            disabled={building || !canBuild}
            onPress={build}
            style={styles.newLoop}
          >
            <Icon
              name={{ ios: 'arrow.clockwise', android: 'refresh' }}
              size={22}
              tintColor={colors.text}
            />
            <AppText variant="button">{t.routes.auto.newLoop}</AppText>
          </PressableScale>
        ) : undefined
      }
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
          <RouteTypePicker value={type} onChange={changeType} />
          <TargetDistanceStepper
            targetM={targetM}
            onLess={() => {
              setTargetM((m) => stepTarget(m, type, -1));
            }}
            onMore={() => {
              setTargetM((m) => stepTarget(m, type, 1));
            }}
          />
          <View style={styles.toggles}>
            <InlineToggle
              label={t.routes.auto.preferNewLand}
              hint={t.routes.auto.preferNote}
              value={preferNewLand}
              onChange={setPreferNewLand}
            />
            <InlineToggle
              label={t.routes.auto.startNearMeToggle}
              hint={t.routes.auto.startNearMeHint}
              value={fromMe}
              disabled={!located}
              onChange={setStartNearMe}
            />
          </View>
          <FormError message={errorMessage} />
          {shown ? (
            <ProjectionLine state={projection} failedMessage={t.routes.auto.projectionFailed} />
          ) : null}
          {shown ? (
            <Button
              label={t.routes.save}
              disabled={building}
              onPress={() => {
                setNaming(true);
              }}
            />
          ) : (
            <Button
              label={t.routes.auto.build}
              busy={building}
              disabled={!canBuild}
              onPress={build}
            />
          )}
        </>
      )}
    </PlanningLayout>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    toggles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
    newLoop: {
      alignSelf: 'center',
      minHeight: touch.min + spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.full,
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
  }),
);
