import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { hasUnfinishedActivity } from '@/features/activity/recorder';
import { logCode } from '@/lib/logCode';
import { readPreference, writePreference } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';

import { currentAppBuild } from './appBuild';
import { fetchMinVersion } from './minVersionApi';
import {
  gateState,
  isVersionBelow,
  minVersionSchema,
  resolveMinVersion,
  type GateState,
  type MinVersion,
} from './updateCheck';

const cacheKey = 'qabza.minAppVersion';
const cachedSchema = minVersionSchema.nullable();
// While a too-old build waits for a recording to be saved or discarded: how often to look again (one SQLite read).
const recordingPollMs = 5_000;

const build = currentAppBuild();

function readCached(): Promise<MinVersion | null> {
  return readPreference<MinVersion | null>(cacheKey, cachedSchema, null);
}

const sources = {
  fetchMin: () =>
    build
      ? fetchMinVersion(supabase, build.platform).catch((caught: unknown) => {
          // Offline is normal here: the cached minimum (or none) takes over.
          logCode('Min version check failed', caught);
          return null;
        })
      : Promise.resolve(null),
  readCached,
  writeCached: (min: MinVersion) => writePreference(cacheKey, min),
};

/**
 * Whether this build may run: checked on open and every return to the foreground. Null until the remembered minimum
 * is read (a block already seen holds offline at once); the server's answer follows without holding anything up.
 */
export function useUpdateGate(): GateState | null {
  const [min, setMin] = useState<MinVersion | null | undefined>(undefined);
  // null = not looked yet: a block never shows before we know nothing is recording.
  const [recording, setRecording] = useState<boolean | null>(null);
  const latestRef = useRef(0);

  const refresh = useCallback(async () => {
    const ticket = ++latestRef.current;
    const resolved = await resolveMinVersion(sources);
    if (ticket === latestRef.current) setMin(resolved);
  }, []);

  useEffect(() => {
    let alive = true;
    void readCached().then((cached) => {
      if (!alive) return;
      setMin((current) => (current === undefined ? cached : current));
      void refresh();
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, [refresh]);

  const tooOld = !!build && !!min && isVersionBelow(build.version, min.minVersion);

  useEffect(() => {
    if (!tooOld) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      // Can't tell: treat it as recording (never block on a guess) and look again.
      const unfinished = await hasUnfinishedActivity().catch((caught: unknown) => {
        logCode('Recording check failed', caught);
        return true;
      });
      if (!alive) return;
      setRecording(unfinished);
      if (unfinished) timer = setTimeout(() => void look(), recordingPollMs);
    };
    void look();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      // Look again next time: a minimum lifted and raised again must not reuse an old "not recording".
      setRecording(null);
    };
  }, [tooOld]);

  if (min === undefined) return null;
  return gateState(build, min, recording ?? true);
}
