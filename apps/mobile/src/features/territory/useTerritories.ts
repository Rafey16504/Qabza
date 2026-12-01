import { useEffect, useRef, useState } from 'react';

import { useAuth } from '@/features/auth/authContext';
import type { MapViewport } from '@/features/map/types';
import { supabase } from '@/lib/supabase';

import { fetchTerritories, watchOwnCaptures, type Territory } from './territoryApi';
import { territoryConfig } from './territoryConfig';
import { needsRefetch } from './territoryViewport';

function logCode(message: string, error: unknown): void {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  console.warn(message, code);
}

interface FetchedView {
  viewport: MapViewport;
  captures: number;
}

export interface TerritoriesState {
  territories: Territory[];
  /** The view is too wide to show territory; ask the player to zoom in. */
  zoomedOut: boolean;
  /** The last fetch failed; the shapes shown (if any) are from before. */
  failed: boolean;
}

/**
 * Territory for the map's viewport: fetched once the map settles (debounced) somewhere the last fetch didn't
 * cover, and again whenever one of the player's captures finishes. Shapes from the previous fetch stay up while
 * the next one loads.
 */
export function useTerritories(viewport: MapViewport | null): TerritoriesState {
  const ownerId = useAuth().session?.user.id ?? null;
  const [territories, setTerritories] = useState<Territory[]>([]);
  const [failed, setFailed] = useState(false);
  const [captures, setCaptures] = useState(0);
  // What the shapes on screen (or the request in flight) were fetched for: the map reports every time it settles,
  // and small moves inside that area (a camera following the player) neither refetch nor cancel the request.
  const fetchedRef = useRef<FetchedView | null>(null);
  const inFlightRef = useRef<{ request: FetchedView; controller: AbortController } | null>(null);
  const zoomedOut = viewport !== null && viewport.zoom < territoryConfig.minZoom;

  useEffect(() => {
    if (ownerId === null) return;
    return watchOwnCaptures(
      supabase,
      ownerId,
      () => {
        setCaptures((n) => n + 1);
      },
      (error: unknown) => {
        // Panning still refetches, so a dead channel only delays the update.
        logCode('Own capture channel failed', error);
      },
    );
  }, [ownerId]);

  useEffect(() => {
    if (viewport === null || zoomedOut) return;
    const covered = inFlightRef.current?.request ?? fetchedRef.current;
    if (covered?.captures === captures && !needsRefetch(covered.viewport, viewport)) return;
    const timer = setTimeout(() => {
      inFlightRef.current?.controller.abort();
      const request = { viewport, captures };
      const controller = new AbortController();
      inFlightRef.current = { request, controller };
      const settle = (): boolean => {
        if (controller.signal.aborted) return false;
        inFlightRef.current = null;
        return true;
      };
      fetchTerritories(supabase, viewport, controller.signal).then(
        (next) => {
          if (!settle()) return;
          fetchedRef.current = request;
          setTerritories(next);
          setFailed(false);
        },
        (error: unknown) => {
          if (!settle()) return;
          logCode('Territory fetch failed', error);
          setFailed(true);
        },
      );
    }, territoryConfig.refetchDebounceMs);
    return () => {
      clearTimeout(timer);
    };
  }, [viewport, zoomedOut, captures]);

  useEffect(
    () => () => {
      inFlightRef.current?.controller.abort();
    },
    [],
  );

  return { territories: zoomedOut ? [] : territories, zoomedOut, failed: failed && !zoomedOut };
}
