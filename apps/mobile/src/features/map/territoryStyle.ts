import { colors } from '@/theme';

// How territory looks. Mine vs others differ by outline (solid and thick vs dashed) as well as by colour
// (saffron vs sky, apart for all common colour-vision types); outlines clear 3:1 on the night map (colors.test.ts).
export const territoryStyle = {
  mine: { color: colors.mine, fillOpacity: 0.28, lineWidth: 3, dashed: false },
  others: { color: colors.others, fillOpacity: 0.18, lineWidth: 2, dashed: true },
} as const;
