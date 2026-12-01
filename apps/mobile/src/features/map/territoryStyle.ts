import type { Colors } from '@/theme';

// How territory looks. Mine vs others differ by outline (solid and thick vs dashed) as well as by colour (magenta vs
// turquoise, checked apart for protan/deutan/tritan vision); outlines clear 3:1 on both basemaps (colors.test.ts).
export function territoryStyleFor(colors: Colors) {
  return {
    mine: { color: colors.mine, fillOpacity: 0.28, lineWidth: 3, dashed: false },
    others: { color: colors.others, fillOpacity: 0.18, lineWidth: 2, dashed: true },
  } as const;
}
