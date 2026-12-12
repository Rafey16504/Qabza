import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

import { describeBundle, type Bundle } from './bundle';

/** What this phone runs: its installed version, and which JavaScript it launched. */
export interface RunningBuild {
  version: string | null;
  bundle: Bundle;
}

/** `runtimeVersion` follows `version`, so the config's version is the installed native one (see appBuild.ts). */
export function runningBuild(): RunningBuild {
  const manifest: unknown = Updates.manifest;
  const metadata =
    typeof manifest === 'object' && manifest !== null && 'metadata' in manifest
      ? manifest.metadata
      : undefined;
  return {
    version: Constants.expoConfig?.version ?? null,
    bundle: describeBundle({
      isEnabled: Updates.isEnabled,
      isEmbeddedLaunch: Updates.isEmbeddedLaunch,
      updateId: Updates.updateId,
      metadata,
    }),
  };
}
