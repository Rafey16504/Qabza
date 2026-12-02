import { getLocales } from 'expo-localization';
import { reloadAppAsync } from 'expo';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nManager } from 'react-native';
import { z } from 'zod';

import { logCode } from '@/lib/logCode';
import { readPreference, writePreference } from '@/lib/preferences';

import { I18nContext, type I18nState } from './i18nContext';
import {
  deviceLanguage,
  isRtl,
  languageKey,
  languageSchema,
  needsDirectionReload,
  offeredLanguage,
  setCurrentLanguage,
  stringsFor,
  type Language,
} from './language';

const reloadKey = 'qabza.directionReloadAtMs';

/**
 * Lines React Native's layout direction up with the language. forceRTL only applies to the next JS load, so a change
 * reloads the app (owner's call, step 18). Returns true when a reload is under way.
 */
async function syncDirection(language: Language): Promise<boolean> {
  const lastReloadAtMs = await readPreference(reloadKey, z.number().nullable(), null);
  const nowMs = Date.now();
  if (!needsDirectionReload(language, I18nManager.isRTL, lastReloadAtMs, nowMs)) return false;
  const rtl = isRtl(language);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  await writePreference(reloadKey, nowMs);
  try {
    await reloadAppAsync('Layout direction changed');
    return true;
  } catch (caught) {
    logCode('Direction reload failed', caught);
    return false;
  }
}

/**
 * The player's language: their pick, else the device's first language Qabza speaks (only offered ones). Renders nothing until it's
 * known (the splash stays up), so no screen draws in the wrong language or direction first.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language | null>(null);

  useEffect(() => {
    const load = { cancelled: false };
    void (async () => {
      const fallback = deviceLanguage(getLocales());
      const stored = await readPreference(languageKey, languageSchema.nullable(), null);
      // A paused language (Urdu, step 26b-1) falls back to English, and the layout un-mirrors.
      const next = offeredLanguage(stored ?? fallback);
      if (await syncDirection(next)) return;
      if (load.cancelled) return;
      setCurrentLanguage(next);
      setLanguage(next);
    })();
    return () => {
      load.cancelled = true;
    };
  }, []);

  const chooseLanguage = useCallback(async (next: Language) => {
    await writePreference(languageKey, next);
    setCurrentLanguage(next);
    setLanguage(next);
    await syncDirection(next);
  }, []);

  const value = useMemo<I18nState | null>(
    () =>
      language ? { language, strings: stringsFor[language], setLanguage: chooseLanguage } : null,
    [language, chooseLanguage],
  );

  if (!value) return null;
  return <I18nContext value={value}>{children}</I18nContext>;
}
