import type { ActivityType } from '@qabza/shared';
import { useEffect, useState } from 'react';

import type { LatLng } from '@/features/map/types';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { toPath } from './routeDraft';
import { projectRouteCapture, type RouteProjection } from './routesApi';
import { routesConfig } from './routesConfig';

export type ProjectionState =
  | { status: 'empty' }
  | { status: 'loading'; last: RouteProjection | null }
  | { status: 'ready'; projection: RouteProjection }
  | { status: 'error' };

/**
 * The server's projected capture of the line being drawn, refreshed once the drawing has been still for a moment
 * (only the latest line's answer is kept). An empty line projects nothing.
 */
export function useRouteProjection(line: LatLng[], type: ActivityType): ProjectionState {
  // The answer for one exact line + type; a newer line makes it stale until its own answer arrives.
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [lastGood, setLastGood] = useState<RouteProjection | null>(null);
  const enough = line.length >= 2;

  useEffect(() => {
    if (!enough) return;
    let current = true;
    const timer = setTimeout(() => {
      projectRouteCapture(supabase, toPath(line), type).then(
        (projection) => {
          if (!current) return;
          setAnswer({ line, type, projection });
          setLastGood(projection);
        },
        (error: unknown) => {
          if (!current) return;
          logCode('Route projection failed', error);
          setAnswer({ line, type, projection: null });
        },
      );
    }, routesConfig.projectionDebounceMs);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [line, type, enough]);

  if (!enough) return { status: 'empty' };
  if (answer?.line !== line || answer.type !== type) return { status: 'loading', last: lastGood };
  return answer.projection
    ? { status: 'ready', projection: answer.projection }
    : { status: 'error' };
}

interface Answer {
  line: LatLng[];
  type: ActivityType;
  /** Null when the request failed. */
  projection: RouteProjection | null;
}
