import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { fetchMyRoutes, type SavedRoute } from './routesApi';

export type MyRoutesState =
  { status: 'loading' } | { status: 'ready'; routes: SavedRoute[] } | { status: 'error' };

/** The player's saved routes, reloaded whenever the screen comes into focus (e.g. back from drawing one). */
export function useMyRoutes(): {
  state: MyRoutesState;
  reload: () => void;
  /** Applies a change made on this screen without a refetch (rename, delete). */
  update: (change: (routes: SavedRoute[]) => SavedRoute[]) => void;
} {
  const [state, setState] = useState<MyRoutesState>({ status: 'loading' });
  const load = useCallback(() => {
    let current = true;
    fetchMyRoutes(supabase).then(
      (routes) => {
        if (current) setState({ status: 'ready', routes });
      },
      (error: unknown) => {
        if (!current) return;
        logCode('Routes fetch failed', error);
        setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
      },
    );
    return () => {
      current = false;
    };
  }, []);

  useFocusEffect(load);

  const reload = useCallback(() => {
    load();
  }, [load]);
  const update = useCallback((change: (routes: SavedRoute[]) => SavedRoute[]) => {
    setState((prev) =>
      prev.status === 'ready' ? { status: 'ready', routes: change(prev.routes) } : prev,
    );
  }, []);
  return { state, reload, update };
}
