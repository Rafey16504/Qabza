import { z } from 'zod';

// Step 56: old builds must update. Plain logic (no React Native), so Vitest covers it; useUpdateGate wires it up.

export type AppPlatform = 'android' | 'ios';

/** The build running on this phone: its platform and native `version` (x.y.z). */
export interface AppBuild {
  platform: AppPlatform;
  version: string;
}

const versionPattern = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

export const minVersionSchema = z.object({
  minVersion: z.string().regex(versionPattern),
  /** Play Store / App Store page; '' until Qabza is in the store. */
  storeUrl: z.union([z.literal(''), z.url({ protocol: /^https$/ })]),
});

/** What the server says this platform must run at least (also the cached copy, `qabza.minAppVersion`). */
export type MinVersion = z.infer<typeof minVersionSchema>;

function versionParts(version: string): number[] | null {
  return versionPattern.test(version) ? version.split('.').map(Number) : null;
}

/** True when `version` is older than `min` (1.9.0 < 1.10.0). Anything unparseable is never "older": fail open. */
export function isVersionBelow(version: string, min: string): boolean {
  const have = versionParts(version);
  const need = versionParts(min);
  if (!have || !need) return false;
  for (let index = 0; index < 3; index += 1) {
    const diff = (have[index] ?? 0) - (need[index] ?? 0);
    if (diff !== 0) return diff < 0;
  }
  return false;
}

export interface MinVersionSources {
  fetchMin: () => Promise<MinVersion | null>;
  readCached: () => Promise<MinVersion | null>;
  writeCached: (min: MinVersion) => Promise<void>;
}

/**
 * The newest minimum we can know: the server's answer (remembered for offline), else the last one seen. No answer,
 * a timeout or a bad answer falls back to the cache, and no cache means no minimum: a check never blocks on its own.
 */
export async function resolveMinVersion(sources: MinVersionSources): Promise<MinVersion | null> {
  const fetched = await sources.fetchMin().catch(() => null);
  if (fetched) {
    await sources.writeCached(fetched);
    return fetched;
  }
  return sources.readCached();
}

export type GateState =
  /** The app runs as usual. */
  | { kind: 'open' }
  /** Too old, but an activity is recording or paused: the block waits until it's saved or discarded. */
  | { kind: 'waitingForRecording' }
  /** Too old: only the "Update Qabza" screen. */
  | { kind: 'blocked'; storeUrl: string };

export function gateState(
  build: AppBuild | null,
  min: MinVersion | null,
  recording: boolean,
): GateState {
  if (!build || !min || !isVersionBelow(build.version, min.minVersion)) return { kind: 'open' };
  if (recording) return { kind: 'waitingForRecording' };
  return { kind: 'blocked', storeUrl: min.storeUrl };
}
