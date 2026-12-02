import type { RouteInput } from '@qabza/shared';
import { router } from 'expo-router';
import { useState } from 'react';

import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { routeErrorMessage, saveRoute } from './routesApi';

/** Saves a planned route and goes back to My routes; a failure becomes a message in the player's language. */
export function useSaveRoute() {
  const t = useStrings();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = (input: RouteInput) => {
    setSaving(true);
    setError(null);
    saveRoute(supabase, input).then(
      () => {
        router.back();
      },
      (failure: unknown) => {
        logCode('Route save failed', failure);
        setSaving(false);
        setError(routeErrorMessage(failure, t));
      },
    );
  };

  return {
    saving,
    error,
    save,
    clearError: () => {
      setError(null);
    },
  };
}
