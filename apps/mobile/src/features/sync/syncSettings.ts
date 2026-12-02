import { z } from 'zod';

import { readPreference, writePreference } from '@/lib/preferences';

// Which sources the player turned on, and when (`qabza.workoutSync`). Only workouts that start after enabledAtMs
// are imported (owner's call: no backfill). Cleared on sign out.

const key = 'qabza.workoutSync';

const sourceSettingsSchema = z.object({
  enabledAtMs: z.number().int().nonnegative(),
  lastSyncAtMs: z.number().int().nonnegative().nullable(),
});
export type SourceSettings = z.infer<typeof sourceSettingsSchema>;

const settingsSchema = z.object({ healthConnect: sourceSettingsSchema.nullable() });
export type SyncSettings = z.infer<typeof settingsSchema>;

const off: SyncSettings = { healthConnect: null };

export function readSyncSettings(): Promise<SyncSettings> {
  return readPreference(key, settingsSchema, off);
}

export function writeSyncSettings(settings: SyncSettings): Promise<void> {
  return writePreference(key, settings);
}

export function clearSyncSettings(): Promise<void> {
  return writePreference(key, off);
}
