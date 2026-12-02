import type { ActivityType } from '@qabza/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

export type LoopStart = 'me' | 'mapCentre';

const activityTypes: readonly ActivityType[] = ['walk', 'run', 'cycle'];

interface AutoLoopOptionsProps {
  type: ActivityType;
  onTypeChange: (type: ActivityType) => void;
  start: LoopStart;
  onStartChange: (start: LoopStart) => void;
  /** "Near me" is offered only when the app can read the player's location. */
  canStartNearMe: boolean;
  preferNewLand: boolean;
  onPreferNewLandChange: (prefer: boolean) => void;
}

/** What the loop is for, where it starts and whether it leans towards land that isn't the player's yet. */
export function AutoLoopOptions({
  type,
  onTypeChange,
  start,
  onStartChange,
  canStartNearMe,
  preferNewLand,
  onPreferNewLandChange,
}: AutoLoopOptionsProps) {
  const t = useStrings();
  const starts: { value: LoopStart; label: string }[] = [
    ...(canStartNearMe ? [{ value: 'me' as const, label: t.routes.auto.startNearMe }] : []),
    { value: 'mapCentre', label: t.routes.auto.startMapCentre },
  ];
  return (
    <View style={styles.options}>
      <ChipGroup
        label={t.routes.activityType}
        options={activityTypes.map((value) => ({ value, label: t.activityTypes.label[value] }))}
        value={type}
        onChange={onTypeChange}
      />
      <ChipGroup
        label={t.routes.auto.start}
        options={starts}
        value={start}
        onChange={onStartChange}
      />
      <ChipGroup
        label={t.routes.auto.preferNewLand}
        options={[
          { value: 'off', label: t.routes.snapOff },
          { value: 'on', label: t.routes.snapOn },
        ]}
        value={preferNewLand ? 'on' : 'off'}
        onChange={(value) => {
          onPreferNewLandChange(value === 'on');
        }}
      />
      <AppText variant="label">{t.routes.auto.preferNote}</AppText>
      <AppText variant="label">{t.routes.auto.serviceNote}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.lg },
});
