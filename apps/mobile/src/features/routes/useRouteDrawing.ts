import type { ActivityType } from '@qabza/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { LatLng } from '@/features/map/types';
import { env } from '@/lib/env';

import { mapboxDirections } from './mapboxDirections';
import {
  addPoint,
  clear,
  draftLine,
  emptyHistory,
  redo,
  undo,
  type AddRefusal,
  type DraftHistory,
} from './routeDraft';
import { RoutingError, routingProfileFor, type RoutingProvider } from './routing';

/** What the last tap ran into, shown once under the map. */
export type DrawNotice = AddRefusal | 'snapFailed' | 'noPath';

const defaultProvider = mapboxDirections(env.EXPO_PUBLIC_MAPBOX_TOKEN);

/**
 * The drawing on the Draw route screen: taps add points (snapped legs when snapping is on; a leg that can't be
 * snapped is drawn straight and says so), with undo / redo / clear. Taps wait while a leg is being snapped.
 */
export function useRouteDrawing(type: ActivityType, provider: RoutingProvider = defaultProvider) {
  const [history, setHistory] = useState<DraftHistory>(emptyHistory);
  const [snap, setSnap] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [notice, setNotice] = useState<DrawNotice | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const apply = useCallback((next: DraftHistory | AddRefusal, snapNotice: DrawNotice | null) => {
    if (typeof next === 'string') {
      setNotice(next);
      return;
    }
    setNotice(snapNotice);
    setHistory(next);
  }, []);

  const tap = useCallback(
    (point: LatLng) => {
      if (snapping) return;
      const last = history.present.points.at(-1);
      if (!snap || !last) {
        apply(addPoint(history, point, null), null);
        return;
      }
      const controller = new AbortController();
      abortRef.current = controller;
      setSnapping(true);
      provider.leg(last, point, routingProfileFor(type), controller.signal).then(
        (leg) => {
          if (controller.signal.aborted) return;
          setSnapping(false);
          apply(addPoint(history, point, leg), null);
        },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          setSnapping(false);
          const reason = error instanceof RoutingError ? error.reason : 'unavailable';
          apply(addPoint(history, point, null), reason === 'noRoute' ? 'noPath' : 'snapFailed');
        },
      );
    },
    [apply, history, provider, snap, snapping, type],
  );

  const line = useMemo(() => draftLine(history.present), [history.present]);

  return {
    draft: history.present,
    line,
    canUndo: history.past.length > 0 && !snapping,
    canRedo: history.future.length > 0 && !snapping,
    canClear: history.present.points.length > 0 && !snapping,
    snap,
    setSnap,
    snapping,
    notice,
    tap,
    undo: () => {
      setNotice(null);
      setHistory(undo);
    },
    redo: () => {
      setNotice(null);
      setHistory(redo);
    },
    clear: () => {
      setNotice(null);
      setHistory(clear);
    },
  };
}
