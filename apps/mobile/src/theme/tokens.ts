// Spacing, radius and motion scales (DESIGN.md). Name steps by size, not by use.

/** 4-pt grid. Screen edges use `lg`; related items `sm`, groups `md`/`lg`. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Pair every radius with `borderCurve: 'continuous'`. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

/** Touch targets: 44 pt everywhere, bigger for controls used while moving. */
export const touch = {
  min: 44,
  regular: 52,
  moving: 72,
} as const;

/** Durations (ms). UI motion stays under 300 ms; the claim moment is the one longer beat. */
export const motion = {
  press: 120,
  fast: 180,
  base: 250,
  claim: 900,
  /** Press-in scale for anything tappable. */
  pressScale: 0.97,
} as const;
