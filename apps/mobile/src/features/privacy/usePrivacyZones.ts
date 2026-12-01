import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { fetchZones, type PrivacyZone } from './privacyApi';

export type PrivacyZonesState =
  { status: 'loading' } | { status: 'ready'; zones: PrivacyZone[] } | { status: 'error' };

/** The player's zones, reloaded whenever the screen comes into focus (e.g. back from adding one). */
export function usePrivacyZones(): { state: PrivacyZonesState; reload: () => void } {
  const [state, setState] = useState<PrivacyZonesState>({ status: 'loading' });
  const load = useCallback(() => {
    let current = true;
    fetchZones(supabase).then(
      (zones) => {
        if (current) setState({ status: 'ready', zones });
      },
      (error: unknown) => {
        if (!current) return;
        logCode('Privacy zones fetch failed', error);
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
  return { state, reload };
}
