// QABZA's "Truck Art" palette (DESIGN.md §2), in a dark and a light scheme that follow the system setting.
// Components read the scheme's colours through `useTheme()`; only files loaded before the router (the recorder
// engine) import `brand` statically. Every pair is checked in colors.test.ts; change a value and the test says
// what broke.

export type ColorScheme = 'dark' | 'light';

/** The brand's original Truck Art values: icon, splash, Android notification. Screens use `colors`, never these. */
export const brand = {
  indigo: '#15102B',
  magenta: '#FF2E88',
  marigold: '#FF8A00',
  turquoise: '#19E3C6',
  ink: '#0B0B0B',
} as const;

const dark = {
  background: brand.indigo,
  surface: '#201A3B',
  surfaceRaised: '#221B42',
  border: '#3A3263',
  /** Disabled controls and control outlines only; never text. */
  borderStrong: '#756C9E',
  text: '#FBF3FF',
  textMuted: '#B8AED6',
  /** Magenta: primary actions. Same colour as `mine`, so it always means "yours". */
  accent: brand.magenta,
  onAccent: brand.ink,
  mine: brand.magenta,
  /** Turquoise: every other player's territory (outline/fill only, not body text). */
  others: brand.turquoise,
  /** Marigold: chips, club and older claims, secondary accents. */
  secondary: brand.marigold,
  onSecondary: brand.ink,
  secondaryText: brand.marigold,
  danger: '#FF6B5B',
  onDanger: '#1F0806',
  success: '#5BE37D',
  warning: '#FFD23F',
  onWarning: '#1A1300',
  /** Translucent ground for chips and cards floating over the map. */
  overlay: 'rgba(21, 16, 43, 0.92)',
  /** Ink shadow under map overlays (a `boxShadow`), softer on the day map. */
  shadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
} as const;

export type Colors = { readonly [K in keyof typeof dark]: string };

// Light is derived: magenta and turquoise are darkened until text clears 4.5:1, outlines 3:1 on the day map, and
// mine vs others stay apart under deuteranopia (the spec's #FF2E88 / #119986 have equal luminance and collapse).
const light: Colors = {
  background: '#F4F3FA',
  surface: '#FFFFFF',
  surfaceRaised: '#ECEAF5',
  border: '#DCD8EA',
  borderStrong: '#8A84A6',
  text: '#120F1F',
  textMuted: '#57516E',
  accent: '#94004A',
  onAccent: '#FFFFFF',
  mine: '#94004A',
  others: '#0B8E7A',
  secondary: brand.marigold,
  onSecondary: brand.ink,
  secondaryText: '#A35400',
  danger: '#C62828',
  onDanger: '#FFFFFF',
  success: '#17703A',
  warning: '#8A5A00',
  onWarning: '#FFFFFF',
  overlay: 'rgba(255, 255, 255, 0.94)',
  shadow: '0 4px 16px rgba(18, 15, 31, 0.18)',
};

export const colors: Readonly<Record<ColorScheme, Colors>> = { dark, light };

export type ColorToken = keyof Colors;

const nightMap = {
  land: '#110D24',
  water: '#0B1838',
  park: '#0F2126',
  building: '#1C1636',
  roadMinor: '#272043',
  roadMajor: '#352D5A',
  path: '#30294F',
  boundary: '#352D5A',
  label: '#ABA3CC',
  labelHalo: '#110D24',
  waterLabel: '#8597CF',
  /** The player's live or past route: light core on a dark casing, readable over both territory colours. */
  trail: dark.text,
  trailCasing: brand.indigo,
  /** Privacy zones: neutral, so they never read as anyone's territory. */
  zone: '#C9C3DE',
  /** A planned route (drawn or followed): marigold, dashed, so it reads as a guide and never as anyone's land. */
  plan: brand.marigold,
  /** The player's position while recording, on top of the trail: the blue every map uses, in a white ring. */
  position: '#4A90E2',
  positionRing: '#FFFFFF',
} as const;

export type MapColors = { readonly [K in keyof typeof nightMap]: string };

const dayMap: MapColors = {
  land: '#EDEBF4',
  water: '#CDE2F5',
  park: '#D3EBD4',
  building: '#E0DCEA',
  roadMinor: '#FFFFFF',
  roadMajor: '#FFF1D6',
  path: '#FFFFFF',
  boundary: '#9D97B5',
  label: '#4A4560',
  labelHalo: '#EDEBF4',
  waterLabel: '#3D5F87',
  trail: light.text,
  trailCasing: '#FFFFFF',
  zone: '#57516E',
  plan: '#A35400',
  position: '#1D6FD1',
  positionRing: '#FFFFFF',
};

/** Basemap colours per scheme (features/map/qabzaMapStyle.ts). Territory outlines clear 3:1 on every fill. */
export const mapColors: Readonly<Record<ColorScheme, MapColors>> = {
  dark: nightMap,
  light: dayMap,
};

/** Every basemap fill a territory, trail or zone outline can sit on. */
export function mapFills(map: MapColors): string[] {
  return [map.land, map.water, map.park, map.building, map.roadMinor, map.roadMajor, map.path];
}
