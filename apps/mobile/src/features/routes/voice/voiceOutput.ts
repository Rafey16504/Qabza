import { requireOptionalNativeModule } from 'expo';
import * as Haptics from 'expo-haptics';

import { logCode } from '@/lib/logCode';

// The only binding to modules/qabza-voice: speaks a direction over other audio (ducked, not stopped), plus a buzz
// (Android buzzes with the screen off too; iOS only while the app is open). Not expo-speech: it leaves the audio
// session and audio focus alone, so music would either stop (iOS) or play over the voice at full volume (Android).
// Best effort: a build without the module (before app 1.8.0) stays silent and recording is unaffected.

interface QabzaVoiceNative {
  speak: (text: string) => void;
  stop: () => void;
}

const native = requireOptionalNativeModule<QabzaVoiceNative>('QabzaVoice');

export function speakDirection(text: string): void {
  try {
    native?.speak(text);
  } catch (error) {
    logCode('Voice direction failed', error);
  }
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch((error: unknown) => {
    logCode('Voice direction haptic failed', error);
  });
}

export function stopDirections(): void {
  try {
    native?.stop();
  } catch (error) {
    logCode('Voice stop failed', error);
  }
}
