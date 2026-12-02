import type { ActivityType } from '@qabza/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { formatDistance } from '@/features/activity/format';
import { formatTotalDistance } from '@/features/history/historyFormat';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { MapPlannedRoute, MapViewport } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useTerritories } from '@/features/territory/useTerritories';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

import { DrawToolbar } from './DrawToolbar';
import { RouteBadge } from './RouteBadge';
import { RouteProjectionCard } from './RouteProjectionCard';
import { isSnapped, lineDistanceM, toPath } from './routeDraft';
import { routeErrorMessage, saveRoute } from './routesApi';
import { SaveRouteForm } from './SaveRouteForm';
import { useRouteDrawing } from './useRouteDrawing';
import { useRouteProjection } from './useRouteProjection';

const activityTypes: readonly ActivityType[] = ['walk', 'run', 'cycle'];
// The map compass sits 8 pt from the top end corner and is about 40 pt wide (as on the Map tab).
const compassClearPt = 56;

/**
 * Draw a route: tap the map to add points (snapped to paths when snapping is on), undo / redo / clear, see the
 * distance, whether it closes a loop and what it would capture today, then name and save it.
 */
export function DrawRouteScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const { height } = useWindowDimensions();
  const { access } = useLocationAccess();
  const located = access === 'granted';
  const [following, setFollowing] = useState(true);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const { territories } = useTerritories(viewport);
  const [type, setType] = useState<ActivityType>('walk');
  const drawing = useRouteDrawing(type);
  const projection = useRouteProjection(drawing.line, type);
  const [naming, setNaming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const distanceM = useMemo(() => lineDistanceM(drawing.line), [drawing.line]);
  const planned = useMemo<MapPlannedRoute[]>(
    () => [{ key: 'draft', lines: [drawing.line], selected: true }],
    [drawing.line],
  );
  const canSave = drawing.line.length >= 2 && !drawing.snapping;
  const loopClosed = projection.status === 'ready' && projection.projection.loopClosed;
  const distance = formatDistance(distanceM, t.units);

  const save = (name: string) => {
    setSaving(true);
    setSaveError(null);
    saveRoute(supabase, {
      name,
      activityType: type,
      snapped: isSnapped(drawing.draft),
      path: toPath(drawing.line),
    }).then(
      () => {
        router.back();
      },
      (failure: unknown) => {
        logCode('Route save failed', failure);
        setSaving(false);
        setSaveError(routeErrorMessage(failure, t));
      },
    );
  };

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
          territories={territories}
          plannedRoutes={planned}
          waypoints={drawing.draft.points}
          onPress={naming ? undefined : drawing.tap}
          onViewportChange={setViewport}
        />
        {(drawing.snapping || drawing.notice) && (
          <View pointerEvents="none" style={styles.noticeLane}>
            <View accessibilityLiveRegion="polite" style={styles.notice}>
              {drawing.snapping && <ActivityIndicator size="small" color={colors.textMuted} />}
              <AppText variant="labelStrong" style={styles.noticeText}>
                {drawing.snapping
                  ? t.routes.snapping
                  : drawing.notice && t.routes.notices[drawing.notice]}
              </AppText>
            </View>
          </View>
        )}
      </View>
      <ScrollView
        style={{ maxHeight: height * 0.55 }}
        contentContainerStyle={styles.panel}
        keyboardShouldPersistTaps="handled"
      >
        {naming ? (
          <SaveRouteForm
            suggestedName={t.routes.defaultName(formatTotalDistance(distanceM, t.units))}
            busy={saving}
            error={saveError}
            onSave={save}
            onCancel={() => {
              setNaming(false);
              setSaveError(null);
            }}
          />
        ) : (
          <>
            {drawing.line.length === 0 && (
              <AppText variant="bodyStrong">{t.routes.drawHint}</AppText>
            )}
            <View style={styles.statsRow}>
              <View accessible accessibilityLabel={`${t.routes.distance}: ${distance.spoken}`}>
                <AppText variant="overline">{t.routes.distance}</AppText>
                <AppText variant="metric">{`${distance.value} ${distance.unit}`}</AppText>
              </View>
              {loopClosed && <RouteBadge label={t.routes.loopClosed} />}
            </View>
            <RouteProjectionCard state={projection} />
            <DrawToolbar
              canUndo={drawing.canUndo}
              canRedo={drawing.canRedo}
              canClear={drawing.canClear}
              onUndo={drawing.undo}
              onRedo={drawing.redo}
              onClear={drawing.clear}
            />
            <Button
              label={t.routes.save}
              disabled={!canSave}
              onPress={() => {
                setNaming(true);
              }}
            />
            <ChipGroup
              label={t.routes.activityType}
              options={activityTypes.map((value) => ({
                value,
                label: t.activityTypes.label[value],
              }))}
              value={type}
              onChange={setType}
            />
            <ChipGroup
              label={t.routes.snap}
              options={[
                { value: 'off', label: t.routes.snapOff },
                { value: 'on', label: t.routes.snapOn },
              ]}
              value={drawing.snap ? 'on' : 'off'}
              onChange={(value) => {
                drawing.setSnap(value === 'on');
              }}
            />
            <AppText variant="label">{t.routes.snapNote}</AppText>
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
    // Clear of the compass in the top end corner.
    noticeLane: {
      position: 'absolute',
      top: spacing.md,
      start: spacing.lg,
      end: compassClearPt,
      alignItems: 'flex-start',
    },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    noticeText: { flexShrink: 1 },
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
