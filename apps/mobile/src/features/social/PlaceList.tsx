import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { cardStyle } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { useLanguage, useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles, spacing, touch } from '@/theme';

import type { Board, Place, PlaceKind } from './leaderboardApi';

/** Countries, then cities, each ranked by their players' land. Tapping one opens its players' board. */
export function PlaceList({ places, board }: { places: Place[] | null; board: Board }) {
  const styles = useStyles();
  const t = useStrings();
  const { language } = useLanguage();
  const s = t.social;
  if (places === null) return null;

  const groups: { kind: PlaceKind; title: string }[] = [
    { kind: 'country', title: s.countries },
    { kind: 'city', title: s.cities },
  ];

  return (
    <View style={styles.section}>
      {groups.map(({ kind, title }) => {
        const list = places.filter((place) => place.kind === kind);
        if (list.length === 0) return null;
        return (
          <View key={kind} style={styles.group}>
            <AppText variant="overline" accessibilityRole="header">
              {title}
            </AppText>
            {list.map((place) => {
              const name = place.name[language];
              const rank = groupThousands(place.rank);
              const area = formatArea(place.areaM2, t.units);
              const players = s.players(place.players, groupThousands(place.players));
              return (
                <PressableScale
                  key={place.id}
                  accessibilityRole="button"
                  accessibilityLabel={s.placeRow(rank, name, area, players)}
                  accessibilityHint={s.placeHint}
                  onPress={() => {
                    router.push({
                      pathname: '/profile/place/[id]',
                      params: { id: place.id, name, board },
                    });
                  }}
                  style={styles.row}
                >
                  <AppText variant="labelStrong" style={styles.rank}>
                    {s.rankValue(rank)}
                  </AppText>
                  <View style={styles.name}>
                    <AppText variant="bodyStrong" numberOfLines={2}>
                      {name}
                    </AppText>
                    <AppText variant="caption">{players}</AppText>
                  </View>
                  <AppText variant="labelStrong">{area}</AppText>
                </PressableScale>
              );
            })}
          </View>
        );
      })}
      <AppText variant="caption">{s.placesNote}</AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    section: { gap: spacing.lg },
    group: { gap: spacing.sm },
    row: {
      ...cardStyle(colors),
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    rank: { minWidth: spacing.xxl, textAlign: 'center' },
    name: { flex: 1, gap: spacing.xs },
  }),
);
