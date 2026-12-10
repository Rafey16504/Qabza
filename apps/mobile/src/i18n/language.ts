import { z } from 'zod';

import { en, type Strings } from './strings/en';

// Pure language logic (no React Native), shared by the provider, the recorder's notification and tests.

export const languageSchema = z.enum(['en', 'ur']);
export type Language = z.infer<typeof languageSchema>;
export const languages = languageSchema.options;

/** AsyncStorage key for the player's pick (CODING_PRACTICES: device preferences live under `qabza.*`). */
export const languageKey = 'qabza.language';

// Urdu's strings are archived (apps/mobile/archive/urdu, owner 2026-12-10: English only, no Urdu upkeep), so 'ur'
// reads English. The language, RTL and font plumbing stay; restoring ur.ts here (and in offeredLanguages) revives it.
export const stringsFor: Record<Language, Strings> = { en, ur: en };

/** Each language's own name, shown in the picker in its own script whatever the app language is. */
export const languageNames: Record<Language, string> = { en: 'English', ur: 'اردو' };

/** The languages players can use now: English only (Urdu archived, see stringsFor). */
export const offeredLanguages: readonly Language[] = ['en'];

/** A stored or device language the app doesn't offer now falls back to English. */
export function offeredLanguage(language: Language): Language {
  return offeredLanguages.includes(language) ? language : 'en';
}

export function isRtl(language: Language): boolean {
  return language === 'ur';
}

/** The first device language Qabza speaks, else English. */
export function deviceLanguage(locales: readonly { languageCode: string | null }[]): Language {
  for (const { languageCode } of locales) {
    const parsed = languageSchema.safeParse(languageCode);
    if (parsed.success) return parsed.data;
  }
  return 'en';
}

/** Reloads closer together than this are skipped, so a platform that ignores forceRTL can't loop. */
export const directionReloadGuardMs = 15_000;

/**
 * Whether the layout direction needs a reload to match the language: React Native applies `forceRTL` only to the
 * next JS load. `lastReloadAtMs` is when the app last reloaded for this reason (null if never).
 */
export function needsDirectionReload(
  language: Language,
  layoutIsRtl: boolean,
  lastReloadAtMs: number | null,
  nowMs: number,
): boolean {
  if (isRtl(language) === layoutIsRtl) return false;
  return lastReloadAtMs === null || nowMs - lastReloadAtMs > directionReloadGuardMs;
}

// The language outside React (the recorder's foreground notification is set up in plain modules).
let current: Language = 'en';

export function setCurrentLanguage(language: Language): void {
  current = language;
}

export function currentStrings(): Strings {
  return stringsFor[current];
}
