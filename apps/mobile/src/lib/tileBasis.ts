/** From this system font scale up, things side by side stack, or their words break mid-word. */
export const largeFromFontScale = 1.3;

/**
 * A `flexBasis` for tiles that share a wrapping row: grown with the font scale, and the whole row from
 * `largeFromFontScale` up, so spaced-out uppercase labels ("DISTANCE") and values ("12:53") never break mid-word.
 */
export function tileBasis(basisPt: number, fontScale: number): { flexBasis: number | '100%' } {
  return { flexBasis: fontScale >= largeFromFontScale ? '100%' : basisPt * fontScale };
}
