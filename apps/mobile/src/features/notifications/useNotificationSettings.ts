import { useCallback, useState } from 'react';

import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { useRemote } from '@/lib/useRemote';
import { supabase } from '@/lib/supabase';

import {
  fetchNotificationPreferences,
  saveQuietHours,
  type NotificationPreferences,
  type NotificationSettings,
} from './notificationsApi';
import { applyNotificationSettings, type ApplyResult } from './pushRegistration';

export type SettingsNotice = Exclude<ApplyResult, 'on' | 'off' | 'kept'> | 'saveFailed' | null;

const logLoadError = (error: unknown) => {
  logCode('Notification settings load failed', error);
};

/** Account → Notifications: the server's choices, changed one switch at a time (the system prompt only on a yes). */
export function useNotificationSettings() {
  const t = useStrings();
  const channels = t.notifications.channels;
  const load = useCallback(() => fetchNotificationPreferences(supabase), []);
  const { data, failed, refresh } = useRemote(load, logLoadError);
  // What the player just chose, shown before (and if) the server confirms.
  const [chosen, setChosen] = useState<NotificationPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<SettingsNotice>(null);
  const preferences = chosen ?? data;

  const save = useCallback(
    (next: NotificationPreferences, request: Promise<ApplyResult>) => {
      setChosen(next);
      setSaving(true);
      request
        .then(
          (result) => {
            // Turning a type off or changing quiet hours ('kept') leaves a standing "blocked" / "unavailable" line.
            if (result === 'blocked' || result === 'unavailable') setNotice(result);
            else if (result === 'kept')
              setNotice((shown) => (shown === 'saveFailed' ? null : shown));
            else setNotice(null);
            refresh();
          },
          (error: unknown) => {
            logCode('Notification settings save failed', error);
            setChosen(null);
            setNotice('saveFailed');
          },
        )
        .finally(() => {
          setSaving(false);
        });
    },
    [refresh],
  );

  const change = useCallback(
    (key: keyof NotificationSettings, value: boolean) => {
      if (preferences === null || saving) return;
      const types = { ...preferences.types, [key]: value };
      save(
        { ...preferences, types },
        applyNotificationSettings(supabase, types, preferences.types, channels),
      );
    },
    [preferences, saving, channels, save],
  );

  /** Only saved: no system prompt, no registration. */
  const changeQuietHours = useCallback(
    (quietHours: boolean) => {
      if (preferences === null || saving) return;
      save(
        { ...preferences, quietHours },
        saveQuietHours(supabase, quietHours).then(() => 'kept' as const),
      );
    },
    [preferences, saving, save],
  );

  return {
    preferences,
    loadFailed: failed && preferences === null,
    reload: refresh,
    saving,
    notice,
    change,
    changeQuietHours,
  };
}
