import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { InlineToggle } from '@/components/ui/InlineToggle';
import { MapPanel, mapPanelOverlapPt } from '@/components/ui/MapPanel';
import { PressableScale } from '@/components/ui/PressableScale';
import { TopBar } from '@/components/ui/TopBar';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { MapPlannedRoute, MapViewport } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useTerritories } from '@/features/territory/useTerritories';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles, spacing, touch, useTheme } from '@/theme';

import { followRoute, useFollowedRoute } from './followedRoute';
import { RouteRow } from './RouteRow';
import type { SavedRoute } from './routesApi';
import { useMyRoutes } from './useMyRoutes';

/**
 * My routes: the player's routes (and territory) on a full-screen map. The panel holds the layer switches, the way
 * to draw or auto-build a new route, and the list of routes (folded away until asked for): tapping one selects it
 * (bolder on the map) and shows Follow / Rename / Delete.
 */
export function RoutesScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const { height } = useWindowDimensions();
  const { access } = useLocationAccess();
  const { state, reload, update } = useMyRoutes();
  const followed = useFollowedRoute();
  const [showRoutes, setShowRoutes] = useState(true);
  const [showTerritory, setShowTerritory] = useState(true);
  const [listOpen, setListOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [barHeight, setBarHeight] = useState(0);
  const { territories } = useTerritories(showTerritory ? viewport : null);

  const routes = useMemo(() => (state.status === 'ready' ? state.routes : []), [state]);
  const planned = useMemo<MapPlannedRoute[]>(
    () =>
      showRoutes
        ? routes.map((r) => ({ key: r.id, lines: r.lines, selected: r.id === selectedId }))
        : [],
    [showRoutes, routes, selectedId],
  );
  // Framed on every saved route when the map opens (the map waits for the list, so this is known up front).
  const fitBounds = useMemo(() => boundsOf(routes.flatMap((r) => r.lines.flat())), [routes]);

  const onRenamed = (route: SavedRoute, name: string) => {
    update((list) => list.map((r) => (r.id === route.id ? { ...r, name } : r)));
    if (followed?.id === route.id) followRoute({ ...route, name });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.flex}>
        {state.status === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} accessibilityLabel={t.map.loading} />
          </View>
        ) : (
          <QabzaMap
            showUserLocation={access === 'granted'}
            following={fitBounds === null && access === 'granted'}
            fitBounds={fitBounds ?? undefined}
            topInset={barHeight}
            bottomInset={mapPanelOverlapPt}
            territories={showTerritory ? territories : []}
            plannedRoutes={planned}
            onViewportChange={setViewport}
          />
        )}
        <View
          style={styles.top}
          pointerEvents="box-none"
          onLayout={(event) => {
            setBarHeight(event.nativeEvent.layout.height);
          }}
        >
          <TopBar>
            <BackButton
              accessibilityLabel={t.routes.back}
              onPress={() => {
                router.back();
              }}
            />
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
              {t.routes.myRoutes}
            </AppText>
          </TopBar>
        </View>
      </View>
      <MapPanel>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t.routes.allRoutes(groupThousands(routes.length))}
          accessibilityHint={t.routes.listHint}
          accessibilityState={{ expanded: listOpen }}
          onPress={() => {
            setListOpen((open) => !open);
          }}
          style={styles.listToggle}
        >
          <AppText variant="overline">{t.routes.allRoutes(groupThousands(routes.length))}</AppText>
          <Icon
            name={
              listOpen
                ? { ios: 'chevron.down', android: 'keyboard_arrow_down' }
                : { ios: 'chevron.up', android: 'keyboard_arrow_up' }
            }
            size={20}
            tintColor={colors.textMuted}
          />
        </PressableScale>
        {listOpen ? (
          <FlatList
            style={{ maxHeight: height * 0.4 }}
            keyboardShouldPersistTaps="handled"
            data={routes}
            keyExtractor={(route) => route.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              state.status === 'error' ? (
                <View style={styles.empty}>
                  <AppText variant="body">{t.routes.loadFailed}</AppText>
                  <Button label={t.common.tryAgain} variant="secondary" onPress={reload} />
                </View>
              ) : state.status === 'ready' ? (
                <View style={styles.empty}>
                  <AppText variant="bodyStrong">{t.routes.empty}</AppText>
                  <AppText variant="label">{t.routes.emptyBody}</AppText>
                </View>
              ) : undefined
            }
            renderItem={({ item }) => (
              <RouteRow
                route={item}
                selected={item.id === selectedId}
                followed={followed?.id === item.id}
                onSelect={() => {
                  setSelectedId((current) => (current === item.id ? null : item.id));
                }}
                onRenamed={(name) => {
                  onRenamed(item, name);
                }}
                onDeleted={() => {
                  update((list) => list.filter((r) => r.id !== item.id));
                  setSelectedId(null);
                }}
              />
            )}
          />
        ) : null}
        <View style={styles.toggles}>
          <InlineToggle label={t.routes.showRoutes} value={showRoutes} onChange={setShowRoutes} />
          <InlineToggle
            label={t.routes.showTerritory}
            value={showTerritory}
            onChange={setShowTerritory}
          />
        </View>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button
              label={t.routes.manual}
              variant="secondary"
              onPress={() => {
                router.push('/routes/draw');
              }}
            />
          </View>
          <View style={styles.action}>
            <Button
              label={t.routes.autoBuild}
              onPress={() => {
                router.push('/routes/auto');
              }}
            />
          </View>
        </View>
      </MapPanel>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    top: { position: 'absolute', top: 0, start: 0, end: 0 },
    title: { flex: 1 },
    listToggle: {
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
    },
    list: { gap: spacing.md },
    empty: { gap: spacing.sm, paddingVertical: spacing.sm },
    toggles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    action: { flexGrow: 1, flexBasis: 0 },
  }),
);
