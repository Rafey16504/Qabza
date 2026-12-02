import type { Basemap } from './types';

// Territory skins (step 25): fill patterns a player unlocks with badges, drawn on their land for everyone. The server
// keeps the catalogue (private.skins) and each player's choice; the pattern tiles are app assets rendered by
// scripts/skin_patterns.py. A pattern sits over the owner's fill and under the outlines, so mine vs others still
// differs by colour and by outline (solid vs dashed).

export const skinIds = ['plain', 'stripes', 'dots', 'chevrons', 'jaali', 'phool'] as const;
export type SkinId = (typeof skinIds)[number];
export type PatternSkinId = Exclude<SkinId, 'plain'>;

export function isSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && (skinIds as readonly string[]).includes(value);
}

/** A skin the app doesn't know (a newer server) draws as plain rather than failing. */
export function toSkinId(value: unknown): SkinId {
  return isSkinId(value) ? value : 'plain';
}

/** Pale ink on the night map, dark ink on the day map. */
export const patternInk: Record<Basemap, 'dark' | 'light'> = { night: 'dark', day: 'light' };

/** The map image name of a skin's pattern tile for a basemap. */
export function skinImageId(skin: PatternSkinId, basemap: Basemap): string {
  return `qabza-skin-${skin}-${patternInk[basemap]}`;
}
