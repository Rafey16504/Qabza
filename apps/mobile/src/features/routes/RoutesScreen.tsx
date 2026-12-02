import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { boundsOf } from '@/features/map/mapBounds';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { MapPlannedRoute, MapViewport } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useTerritories } from '@/features/territory/useTerritories';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { followRoute, useFollowedRoute } from './followedRoute';
import { RouteRow } from './RouteRow';
import type { SavedRoute } from './routesApi';
import { useMyRoutes } from './useMyRoutes';

type MapLayers = 'routes' | 'territory' | 'both';

/**
 * My routes: a map of the player's routes (and/or territory), the list under it. Tapping a route selects it (bolder on
 * the map) and shows Follow / Rename / Delete; "Draw a route" opens the drawing screen, "Build a loop" the loop builder.
 */
export function RoutesScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const { height } = useWindowDimensions();
  const { access } = useLocationAccess();
  const { state, reload, update } = useMyRoutes();
  const followed = useFollowedRoute();
  const [layers, setLayers] = useState<MapLayers>('both');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const showTerritory = layers !== 'routes';
  const { territories } = useTerritories(showTerritory ? viewport : null);

  const routes = useMemo(() => (state.status === 'ready' ? state.routes : []), [state]);
  const planned = useMemo<MapPlannedRoute[]>(
    () =>
      layers === 'territory'
        ? []
        : routes.map((r) => ({ key: r.id, lines: r.lines, selected: r.id === selectedId })),
    [layers, routes, selectedId],
  );
  // Framed on every saved route when the map opens (the map waits for the list, so this is known up front).
  const fitBounds = useMemo(() => boundsOf(routes.flatMap((r) => r.lines.flat())), [routes]);

  const onRenamed = (route: SavedRoute, name: string) => {
    update((list) => list.map((r) => (r.id === route.id ? { ...r, name } : r)));
    if (followed?.id === route.id) followRoute({ ...route, name });
  };

  return (
    <View style={[styles.flex, styles.screen]}>
      <View style={[styles.map, { height: Math.max(220, height * 0.38) }]}>
        {state.status === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} accessibilityLabel={t.map.loading} />
          </View>
        ) : (
          <QabzaMap
            showUserLocation={access === 'granted'}
            following={fitBounds === null && access === 'granted'}
            fitBounds={fitBounds ?? undefined}
            territories={showTerritory ? territories : []}
            plannedRoutes={planned}
            onViewportChange={setViewport}
          />
        )}
      </View>
      <FlatList
        data={routes}
        keyExtractor={(route) => route.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Button
              label={t.routes.draw}
              onPress={() => {
                router.push('/routes/draw');
              }}
            />
            <Button
              label={t.routes.auto.open}
              variant="secondary"
              onPress={() => {
                router.push('/routes/auto');
              }}
            />
            <ChipGroup
              label={t.routes.show}
              options={[
                { value: 'routes', label: t.routes.showRoutes },
                { value: 'territory', label: t.routes.showTerritory },
                { value: 'both', label: t.routes.showBoth },
              ]}
              value={layers}
              onChange={setLayers}
            />
          </View>
        }
        ListEmptyComponent={
          state.status === 'error' ? (
            <View style={styles.empty}>
              <AppText variant="body">{t.routes.loadFailed}</AppText>
              <Button label={t.common.tryAgain} variant="secondary" onPress={reload} />
            </View>
          ) : state.status === 'ready' ? (
            <View style={styles.empty}>
              <AppText variant="heading">{t.routes.empty}</AppText>
              <AppText variant="body">{t.routes.emptyBody}</AppText>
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
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { backgroundColor: colors.background },
    map: { overflow: 'hidden' },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    list: { gap: spacing.md, padding: spacing.lg, paddingBottom: spacing.xxl },
    header: { gap: spacing.lg, paddingBottom: spacing.sm },
    empty: { gap: spacing.sm, paddingVertical: spacing.lg },
  }),
);
