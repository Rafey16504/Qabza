import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { getMotionAccess, requestMotionAccess, type MotionAccess } from './motionSensor';

/** Motion permission state for the options sheet; re-read when the app returns from Settings. */
export function useMotionAccess(): {
  access: MotionAccess;
  request: () => Promise<void>;
  openSettings: () => Promise<void>;
} {
  const [access, setAccess] = useState<MotionAccess>('checking');

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getMotionAccess().then((next) => {
        if (active) setAccess(next);
      });
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return {
    access,
    request: async () => {
      setAccess(await requestMotionAccess());
    },
    openSettings: () => Linking.openSettings(),
  };
}
