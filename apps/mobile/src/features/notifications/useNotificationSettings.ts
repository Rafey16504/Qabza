import { useCallback, useState } from 'react';

import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { useRemote } from '@/lib/useRemote';
import { supabase } from '@/lib/supabase';

import { fetchNotificationSettings, type NotificationSettings } from './notificationsApi';
import { applyNotificationSettings, type ApplyResult } from './pushRegistration';

export type SettingsNotice = Exclude<ApplyResult, 'on' | 'off' | 'kept'> | 'saveFailed' | null;

const logLoadError = (error: unknown) => {
  logCode('Notification settings load failed', error);
};

/** Account → Notifications: the server's choices, changed one switch at a time (the system prompt only on a yes). */
export function useNotificationSettings() {
  const t = useStrings();
  const channels = t.notifications.channels;
  const load = useCallback(() => fetchNotificationSettings(supabase), []);
  const { data, failed, refresh } = useRemote(load, logLoadError);
  // What the player just chose, shown before (and if) the server confirms.
  const [chosen, setChosen] = useState<NotificationSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<SettingsNotice>(null);
  const settings = chosen ?? data;

  const change = useCallback(
    (key: keyof NotificationSettings, value: boolean) => {
      if (settings === null || saving) return;
      const next = { ...settings, [key]: value };
      setChosen(next);
      setSaving(true);
      applyNotificationSettings(supabase, next, settings, channels)
        .then(
          (result) => {
            // Turning a type off ('kept') leaves a standing "blocked" / "unavailable" line as it was.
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
    [settings, saving, channels, refresh],
  );

  return { settings, loadFailed: failed && settings === null, saving, notice, change };
}
