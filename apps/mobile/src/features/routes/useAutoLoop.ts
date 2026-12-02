import type { ActivityType } from '@qabza/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { LatLng } from '@/features/map/types';
import { env } from '@/lib/env';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { buildLoop, type LoopCandidate } from './autoLoop';
import { mapboxDirections } from './mapboxDirections';
import { toPath } from './routeDraft';
import { projectRouteCapture } from './routesApi';
import { RoutingError, routingProfileFor, type RoutingProvider } from './routing';

/** Why a build gave no loop. */
export type AutoLoopFailure = 'noRoute' | 'unavailable';

export type AutoLoopState =
  | { status: 'idle' }
  | { status: 'building'; last: LoopCandidate | null }
  | { status: 'ready'; loop: LoopCandidate; start: LatLng }
  | { status: 'failed'; reason: AutoLoopFailure; last: LoopCandidate | null };

const defaultProvider = mapboxDirections(env.EXPO_PUBLIC_MAPBOX_TOKEN);

/**
 * The Build a loop screen's loop: `build` routes a few candidates from the start and keeps the best one (a newer build
 * cancels an older one). Each build turns to new directions, so building again is "new loop".
 */
export function useAutoLoop(type: ActivityType, provider: RoutingProvider = defaultProvider) {
  const [state, setState] = useState<AutoLoopState>({ status: 'idle' });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const build = useCallback(
    (start: LatLng, targetM: number, preferNewLand: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const lastOf = (s: AutoLoopState) =>
        s.status === 'ready' ? s.loop : 'last' in s ? s.last : null;
      setState((s) => ({ status: 'building', last: lastOf(s) }));
      const profile = routingProfileFor(type);
      buildLoop(
        {
          path: (points, signal) => provider.path(points, profile, signal),
          project: (line) => projectRouteCapture(supabase, toPath(line), type),
        },
        { start, targetM, preferNewLand, seedDeg: Math.random() * 360, signal: controller.signal },
      ).then(
        (loop) => {
          if (controller.signal.aborted) return;
          setState({ status: 'ready', loop, start });
        },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          logCode('Loop build failed', error);
          const reason = error instanceof RoutingError ? error.reason : 'unavailable';
          setState((s) => ({ status: 'failed', reason, last: lastOf(s) }));
        },
      );
    },
    [provider, type],
  );

  /** Forget the loop (e.g. the type or target changed, so it no longer fits). */
  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState({ status: 'idle' });
  }, []);

  return { state, build, reset };
}
