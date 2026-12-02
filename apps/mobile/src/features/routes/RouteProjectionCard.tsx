import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { StatTile } from '@/components/ui/StatTile';
import { useStrings } from '@/i18n';
import { formatArea, formatAreaParts } from '@/lib/formatArea';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { makeStyles, spacing, useTheme } from '@/theme';

import type { RouteProjection } from './routesApi';
import type { ProjectionState } from './useRouteProjection';

/**
 * What the drawn line would capture if done now (the server's corridor + loop maths on today's map): new, taken and
 * already yours. While a refresh runs the last answer stays, marked as being worked out.
 */
export function RouteProjectionCard({
  state,
  failedMessage,
}: {
  state: ProjectionState;
  /** Said when the projection failed (default: the drawing screen's "keep drawing" hint). */
  failedMessage?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const shown: RouteProjection | null =
    state.status === 'ready' ? state.projection : state.status === 'loading' ? state.last : null;

  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <View style={styles.titleRow}>
        <AppText variant="overline">{t.routes.projection.title}</AppText>
        {state.status === 'loading' && (
          <ActivityIndicator
            size="small"
            color={colors.textMuted}
            accessibilityLabel={t.routes.projection.loading}
          />
        )}
      </View>
      {state.status === 'empty' && <AppText variant="label">{t.routes.projection.empty}</AppText>}
      {state.status === 'error' && (
        <AppText variant="label">{failedMessage ?? t.routes.projection.failed}</AppText>
      )}
      {shown && <ProjectionTiles projection={shown} />}
      {shown && (
        <AppText variant="label" style={styles.note}>
          {t.routes.projection.note}
        </AppText>
      )}
    </View>
  );
}

function ProjectionTiles({ projection }: { projection: RouteProjection }) {
  const styles = useStyles();
  const t = useStrings();
  const basis = useScaledBasis(90);
  const tiles = [
    { key: 'new', label: t.routes.projection.new, areaM2: projection.newM2 },
    { key: 'taken', label: t.routes.projection.taken, areaM2: projection.takenM2 },
    { key: 'mine', label: t.routes.projection.mine, areaM2: projection.mineM2 },
  ];
  return (
    <View
      accessible
      accessibilityLabel={t.routes.projection.spoken(
        formatArea(projection.newM2, t.units),
        formatArea(projection.takenM2, t.units),
        formatArea(projection.mineM2, t.units),
      )}
      style={styles.tiles}
    >
      {tiles.map((tile) => {
        const area = formatAreaParts(tile.areaM2, t.units);
        return (
          <StatTile
            key={tile.key}
            label={tile.label}
            value={area.value}
            unit={area.unit}
            style={[styles.tile, basis]}
          />
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    card: { gap: spacing.sm },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    note: { flexShrink: 1 },
    tile: { flexGrow: 1 },
  }),
);
