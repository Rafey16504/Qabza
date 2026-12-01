// QABZA's palette (DESIGN.md). Dark only: the app sits on a night map, so every surface is ink, never pure black.
// Contrast pairs are checked in colors.test.ts; change a value there and the test tells you what broke.

/** Raw palette. Screens use the semantic `colors` below, never these names. */
export const palette = {
  ink950: '#0F1217',
  ink900: '#181C23',
  ink800: '#212731',
  ink700: '#2E3542',
  ink500: '#5C6576',
  ink300: '#A7AEBA',
  chalk: '#F3F0E8',
  /** Saffron: the brand colour and the player's own territory. */
  saffron: '#FFB020',
  saffronDeep: '#1F1503',
  /** Sky: every other player's territory. Saffron vs sky stays apart for all common colour-vision types. */
  sky: '#5BB8F0',
  coral: '#FF7B6B',
  coralDeep: '#2A0D08',
  mint: '#4CD3A5',
  lemon: '#FFD866',
  lemonDeep: '#231B00',
} as const;

export const colors = {
  background: palette.ink950,
  surface: palette.ink900,
  surfaceRaised: palette.ink800,
  border: palette.ink700,
  /** Disabled controls and decorative strokes only; never text. */
  borderStrong: palette.ink500,
  text: palette.chalk,
  textMuted: palette.ink300,
  accent: palette.saffron,
  onAccent: palette.saffronDeep,
  mine: palette.saffron,
  others: palette.sky,
  danger: palette.coral,
  onDanger: palette.coralDeep,
  success: palette.mint,
  warning: palette.lemon,
  onWarning: palette.lemonDeep,
  /** Translucent ink for chips and cards floating over the map. */
  overlay: 'rgba(15, 18, 23, 0.92)',
} as const;

export type ColorToken = keyof typeof colors;

/** The Qabza night basemap (features/map/qabzaNightStyle.ts). Territory outlines must clear 3:1 on every fill. */
export const mapColors = {
  land: '#13171D',
  water: '#0C1C28',
  park: '#14231A',
  building: '#1B2029',
  roadMinor: '#262C35',
  roadMajor: '#3A424E',
  path: '#4F5A4C',
  boundary: '#3A424E',
  label: '#9AA3B1',
  labelHalo: '#13171D',
  waterLabel: '#7896AC',
  /** The player's live or past route: chalk on an ink casing, readable over both territory colours. */
  trail: palette.chalk,
  trailCasing: palette.ink950,
  /** Privacy zones: neutral, so they never read as anyone's territory. */
  zone: '#C9CED6',
} as const;

/** Every basemap fill a territory outline can sit on. */
export const mapFills = [
  mapColors.land,
  mapColors.water,
  mapColors.park,
  mapColors.building,
  mapColors.roadMinor,
  mapColors.roadMajor,
  mapColors.path,
] as const;
