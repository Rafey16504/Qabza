import { z } from 'zod';

import { readPreference, writePreference } from '@/lib/preferences';

import type { SourceId } from './workoutSource';

// Which sources the player turned on, and when (`qabza.workoutSync`), plus saving recordings to Apple Health. Only workouts that start after enabledAtMs
// are imported (owner's call: no backfill). Cleared on sign out.

const key = 'qabza.workoutSync';

const sourceSettingsSchema = z.object({
  enabledAtMs: z.number().int().nonnegative(),
  lastSyncAtMs: z.number().int().nonnegative().nullable(),
});
export type SourceSettings = z.infer<typeof sourceSettingsSchema>;

// One entry per source (a phone has one of them: Health Connect on Android, HealthKit on iOS).
const settingsSchema = z.object({
  healthConnect: sourceSettingsSchema.nullable(),
  healthKit: sourceSettingsSchema.nullable().default(null),
  /** Save finished Qabza recordings to Apple Health (step 29b, iOS). Independent of importing. */
  saveToHealth: z.boolean().default(false),
});
type SyncSettings = z.infer<typeof settingsSchema>;

const off: SyncSettings = { healthConnect: null, healthKit: null, saveToHealth: false };
const fields = { health_connect: 'healthConnect', healthkit: 'healthKit' } as const;

/** The source's settings, null while the player hasn't turned it on. */
export async function readSourceSettings(source: SourceId): Promise<SourceSettings | null> {
  const settings = await readPreference(key, settingsSchema, off);
  return settings[fields[source]];
}

export async function writeSourceSettings(
  source: SourceId,
  value: SourceSettings | null,
): Promise<void> {
  const settings = await readPreference(key, settingsSchema, off);
  await writePreference(key, { ...settings, [fields[source]]: value });
}

/** Whether the player turned on saving their recordings to Apple Health. */
export async function readSaveToHealth(): Promise<boolean> {
  return (await readPreference(key, settingsSchema, off)).saveToHealth;
}

export async function writeSaveToHealth(value: boolean): Promise<void> {
  const settings = await readPreference(key, settingsSchema, off);
  await writePreference(key, { ...settings, saveToHealth: value });
}

export function clearSyncSettings(): Promise<void> {
  return writePreference(key, off);
}
