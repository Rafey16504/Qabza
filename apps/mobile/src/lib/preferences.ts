import AsyncStorage from '@react-native-async-storage/async-storage';
import type { z } from 'zod';

import { logCode } from './logCode';

// Device-only preferences (language, tour seen) under `qabza.*` keys, parsed with Zod; a missing, unreadable or
// malformed value gives the fallback rather than an error.

export async function readPreference<T>(
  key: string,
  schema: z.ZodType<T>,
  fallback: T,
): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch (caught) {
    logCode('Preference read failed', caught);
    return fallback;
  }
}

export async function writePreference(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (caught) {
    logCode('Preference write failed', caught);
  }
}
