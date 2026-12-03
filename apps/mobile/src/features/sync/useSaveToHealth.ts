import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { healthKitWriter } from './healthKit';
import { readSaveToHealth, writeSaveToHealth } from './syncSettings';

export interface SaveToHealthState {
  /** False off iOS or where Apple Health isn't available: nothing to show. */
  available: boolean;
  on: boolean;
  /** On, but Apple Health doesn't allow saving (refused on the sheet or turned off in Health later). */
  notAllowed: boolean;
  busy: boolean;
  setOn: (value: boolean) => void;
}

/** Account → Watches and apps: saving finished Qabza recordings to Apple Health (opt-in, off by default). */
export function useSaveToHealth(): SaveToHealthState {
  const writer = healthKitWriter;
  const available = writer?.available() ?? false;
  const [enabled, setEnabled] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!writer || !available) return;
      let current = true;
      void readSaveToHealth().then((value) => {
        if (!current) return;
        setEnabled(value);
        setAllowed(writer.canWrite());
      });
      return () => {
        current = false;
      };
    }, [writer, available]),
  );

  const setOn = (value: boolean) => {
    if (!writer || busy) return;
    setBusy(true);
    const change = async () => {
      // Apple's sheet comes only when turning it on; the switch stays off if saving isn't allowed there.
      const ok = value ? await writer.requestWrite() : true;
      setAllowed(ok || !value);
      if (value && !ok) return;
      await writeSaveToHealth(value);
      setEnabled(value);
    };
    change()
      .catch(() => {
        setAllowed(false);
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return { available, on: enabled, notAllowed: !allowed, busy, setOn };
}
