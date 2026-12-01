import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { territoryStyleFor } from '@/features/map/territoryStyle';
import { makeStyles, motion, radius, spacing } from '@/theme';

// The game in one picture: a block of the grid where a route claimed a band of cells (yours: solid magenta) next to
// someone else's (dashed turquoise). Decorative; the words beside it say it.
const pattern = ['..ooo.', 'mmmoo.', 'm.mm..', 'mmmmm.'] as const;
const columns = pattern[0].length;

interface Cell {
  id: string;
  kind: 'open' | 'mine' | 'theirs';
  claimOrder: number;
}

const cells: readonly Cell[] = (() => {
  let claimOrder = 0;
  return pattern.flatMap((row, y) =>
    row.split('').map((char, x): Cell => {
      const kind = char === 'm' ? 'mine' : char === 'o' ? 'theirs' : 'open';
      return {
        id: `${String(x)}:${String(y)}`,
        kind,
        claimOrder: kind === 'mine' ? claimOrder++ : 0,
      };
    }),
  );
})();

const cellPt = 34;
const gapPt = spacing.xs;
const staggerMs = 45;

/** The welcome screen's hero motif: the player's cells stamp in one after another (a fade under reduced motion). */
export function ClaimGrid() {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const fade = FadeIn.duration(motion.base).reduceMotion(ReduceMotion.Never);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.grid}>
      {cells.map((cell) => {
        const delayMs = cell.claimOrder * staggerMs;
        const entering =
          cell.kind !== 'mine'
            ? fade
            : reduced
              ? fade.delay(delayMs)
              : ZoomIn.springify()
                  .dampingRatio(0.7)
                  .duration(motion.base)
                  .delay(delayMs)
                  .reduceMotion(ReduceMotion.Never);
        return (
          <Animated.View
            key={cell.id}
            entering={entering}
            style={[styles.cell, styles[cell.kind]]}
          />
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => {
  const look = territoryStyleFor(colors);
  return StyleSheet.create({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: gapPt,
      width: columns * cellPt + (columns - 1) * gapPt,
      alignSelf: 'center',
    },
    cell: { width: cellPt, height: cellPt, borderRadius: radius.sm, borderCurve: 'continuous' },
    mine: {
      backgroundColor: colors.mine,
      borderWidth: look.mine.lineWidth,
      borderColor: colors.mine,
    },
    theirs: {
      borderWidth: look.others.lineWidth,
      borderStyle: 'dashed',
      borderColor: colors.others,
      backgroundColor: colors.surface,
    },
    open: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  });
});
