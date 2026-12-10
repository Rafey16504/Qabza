import { RoundButton } from '@/components/ui/RoundButton';
import { setRecordOption, useRecordOptions } from '@/features/activity/recordOptions';
import { useStrings } from '@/i18n';

import { stopDirections } from './voiceOutput';

/** Mutes or unmutes voice directions over the recorder's map (the same switch as in Recording options). */
export function VoiceMuteButton() {
  const t = useStrings();
  const { voiceDirections } = useRecordOptions();
  return (
    <RoundButton
      icon={{
        ios: voiceDirections ? 'speaker.wave.2.fill' : 'speaker.slash.fill',
        android: voiceDirections ? 'volume_up' : 'volume_off',
      }}
      accessibilityLabel={voiceDirections ? t.record.voiceMute : t.record.voiceUnmute}
      onPress={() => {
        if (voiceDirections) stopDirections();
        setRecordOption('voiceDirections', !voiceDirections);
      }}
    />
  );
}
