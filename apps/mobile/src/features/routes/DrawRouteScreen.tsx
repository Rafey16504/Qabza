import type { ActivityType } from '@qabza/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { InlineToggle } from '@/components/ui/InlineToggle';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatTotalDistance } from '@/features/history/historyFormat';
import { QabzaMap } from '@/features/map/QabzaMap';
import { RecenterButton } from '@/features/map/RecenterButton';
import type { MapPlannedRoute, MapViewport } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useTerritories } from '@/features/territory/useTerritories';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { DrawToolbar } from './DrawToolbar';
import { PlanningLayout } from './PlanningLayout';
import { claimM2, shownProjection } from './projectionSummary';
import { ProjectionLine } from './ProjectionLine';
import { isSnapped, lineDistanceM, toPath } from './routeDraft';
import { RouteStatsBar } from './RouteStatsBar';
import { RouteTypePicker } from './RouteTypePicker';
import { SaveRouteForm } from './SaveRouteForm';
import { useRouteDrawing } from './useRouteDrawing';
import { useRouteProjection } from './useRouteProjection';
import { useSaveRoute } from './useSaveRoute';

/**
 * Draw a route: tap the map to add points (snapped to paths when snapping is on), undo / redo / clear, see the
 * distance, what it would capture today and whether it closes a loop, then name and save it.
 */
export function DrawRouteScreen() {
  const t = useStrings();
  const { access } = useLocationAccess();
  const located = access === 'granted';
  const [following, setFollowing] = useState(true);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const { territories } = useTerritories(viewport);
  const [type, setType] = useState<ActivityType>('walk');
  const drawing = useRouteDrawing(type);
  const projection = useRouteProjection(drawing.line, type);
  const [naming, setNaming] = useState(false);
  const saver = useSaveRoute();

  const distanceM = useMemo(() => lineDistanceM(drawing.line), [drawing.line]);
  const planned = useMemo<MapPlannedRoute[]>(
    () => [{ key: 'draft', lines: [drawing.line], selected: true }],
    [drawing.line],
  );
  const canSave = drawing.line.length >= 2 && !drawing.snapping;
  const shown = shownProjection(projection);
  const loopClosed = projection.status === 'ready' && projection.projection.loopClosed;

  const status = drawing.snapping ? (
    <StatusChip busy label={t.routes.snapping} />
  ) : drawing.notice ? (
    <StatusChip
      icon={{ ios: 'exclamationmark.circle', android: 'info' }}
      label={t.routes.notices[drawing.notice]}
    />
  ) : loopClosed ? (
    <StatusChip
      tone="secondary"
      icon={{ ios: 'arrow.triangle.2.circlepath', android: 'all_inclusive' }}
      label={t.routes.loopClosed}
    />
  ) : drawing.line.length === 0 ? (
    <StatusChip icon={{ ios: 'hand.tap', android: 'touch_app' }} label={t.routes.tapToStart} />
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
          territories={territories}
          plannedRoutes={planned}
          waypoints={drawing.draft.points}
          onPress={naming ? undefined : drawing.tap}
          onViewportChange={setViewport}
        />
      )}
      bar={
        <RouteStatsBar
          distanceM={distanceM}
          captureM2={claimM2(shown)}
          captureBusy={projection.status === 'loading'}
          onBack={() => {
            router.back();
          }}
          onHelp={() => {
            Alert.alert(t.routes.help, t.routes.drawHelp);
          }}
        />
      }
      status={status}
      overMap={
        located ? (
          <View style={styles.recenter}>
            <RecenterButton
              active={following}
              onPress={() => {
                setFollowing(true);
              }}
            />
          </View>
        ) : undefined
      }
    >
      {naming ? (
        <SaveRouteForm
          suggestedName={t.routes.defaultName(formatTotalDistance(distanceM, t.units))}
          busy={saver.saving}
          error={saver.error}
          onSave={(name) => {
            saver.save({
              name,
              activityType: type,
              snapped: isSnapped(drawing.draft),
              path: toPath(drawing.line),
            });
          }}
          onCancel={() => {
            setNaming(false);
            saver.clearError();
          }}
        />
      ) : (
        <>
          <View style={styles.toolsRow}>
            <DrawToolbar
              canUndo={drawing.canUndo}
              canRedo={drawing.canRedo}
              canClear={drawing.canClear}
              onUndo={drawing.undo}
              onRedo={drawing.redo}
              onClear={drawing.clear}
            />
            <InlineToggle
              label={t.routes.snap}
              hint={t.routes.snapNote}
              value={drawing.snap}
              onChange={drawing.setSnap}
            />
          </View>
          <RouteTypePicker value={type} onChange={setType} />
          <ProjectionLine state={projection} />
          <Button
            label={t.routes.save}
            disabled={!canSave}
            onPress={() => {
              setNaming(true);
            }}
          />
        </>
      )}
    </PlanningLayout>
  );
}

const styles = StyleSheet.create({
  toolsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  recenter: { alignSelf: 'flex-end' },
});
