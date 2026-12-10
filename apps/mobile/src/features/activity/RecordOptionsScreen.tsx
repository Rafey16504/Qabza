import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, touch } from '@/theme';

import { recorderConfig } from './recorderConfig';
import { OptionToggleRow } from './OptionToggleRow';
import { useRecordOptions } from './recordOptions';
import { ScreenOffAccessRow } from './ScreenOffAccessRow';
import { useMotionAccess } from './useMotionAccess';

/** The Record tab's options sheet: countdown, keep the screen on, loop alerts, voice directions, screen-off recording and motion. */
export function RecordOptionsScreen() {
  const styles = useStyles();
  const t = useStrings();
  const options = useRecordOptions();
  const motion = useMotionAccess();
  const motionText =
    motion.access === 'granted'
      ? t.recordOptions.motionOn
      : motion.access === 'blocked'
        ? t.recordOptions.motionBlocked
        : motion.access === 'unavailable'
          ? t.recordOptions.motionUnavailable
          : t.recordOptions.motionOff;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <AppText variant="title" accessibilityRole="header">
        {t.recordOptions.title}
      </AppText>
      <OptionToggleRow
        option="countdown"
        label={t.recordOptions.countdown}
        body={t.recordOptions.countdownBody(String(recorderConfig.countdownS))}
        options={options}
      />
      <OptionToggleRow
        option="keepAwake"
        label={t.recordOptions.keepAwake}
        body={t.recordOptions.keepAwakeBody}
        options={options}
      />
      <OptionToggleRow
        option="loopAlerts"
        label={t.recordOptions.loopAlerts}
        body={t.recordOptions.loopAlertsBody}
        options={options}
      />
      <OptionToggleRow
        option="voiceDirections"
        label={t.recordOptions.voiceDirections}
        body={t.recordOptions.voiceDirectionsBody}
        options={options}
      />
      <ScreenOffAccessRow />
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="bodyStrong">{t.recordOptions.motion}</AppText>
          <AppText variant="label" accessibilityLiveRegion="polite">
            {motion.access === 'checking' ? '' : motionText}
          </AppText>
        </View>
      </View>
      {motion.access === 'ask' && (
        <Button label={t.recordOptions.turnOn} onPress={() => void motion.request()} />
      )}
      {motion.access === 'blocked' && (
        <Button
          label={t.recordOptions.openSettings}
          variant="secondary"
          onPress={() => void motion.openSettings()}
        />
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    content: { padding: spacing.xl, gap: spacing.lg },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch.min },
    text: { flex: 1, gap: spacing.xxs },
  }),
);
