import { Linking } from 'react-native';

import { logCode } from '@/lib/logCode';

import type { BackgroundAccess } from './engine/RecorderEngine';
import { recorderEngine } from './recorder';
import { writeBackgroundAsked } from './recordOptions';

/** The system dialog's own name for "background location", which the player is about to look for. */
export const allowAlwaysLabel = (t: { allowAlwaysIos: string; allowAlwaysAndroid: string }) =>
  process.env.EXPO_OS === 'ios' ? t.allowAlwaysIos : t.allowAlwaysAndroid;

/**
 * The path to turning screen-off recording on, from a tap the player made. While the system can still ask it does
 * (Android opens Qabza's location page in Settings, iOS shows its "Change to Always Allow" prompt); after that only
 * the settings app can change it.
 */
export async function openScreenOffSettings(
  background: BackgroundAccess | 'checking',
): Promise<void> {
  await writeBackgroundAsked();
  try {
    if (background === 'undetermined') await recorderEngine.requestBackgroundAccess();
    else await Linking.openSettings();
  } catch (caught) {
    logCode('Screen-off settings failed', caught);
  }
}
