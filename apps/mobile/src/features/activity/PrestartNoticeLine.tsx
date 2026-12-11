import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TextLink } from '@/components/ui/TextLink';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import type { PrestartNotice } from './recordingAccess';

interface PrestartNoticeLineProps {
  notice: Exclude<PrestartNotice, null>;
  onAction: () => void;
}

/** One quiet line over Start when recording access is short: what it means and the way to change it. */
export function PrestartNoticeLine({ notice, onAction }: PrestartNoticeLineProps) {
  const styles = useStyles();
  const t = useStrings();
  const { text, action } = {
    locationAsk: { text: t.record.locationOffNotice, action: t.record.allowLocation },
    locationBlocked: { text: t.record.locationOffNotice, action: t.recordOptions.openSettings },
    servicesOff: { text: t.record.servicesOffNotice, action: t.record.turnOnLocation },
    backgroundOff: { text: t.record.screenOffNotice, action: t.recordOptions.screenOffAction },
  }[notice];
  return (
    <View style={styles.line}>
      <AppText variant="label" style={styles.text}>
        {text}
      </AppText>
      <TextLink label={action} role="button" onPress={onAction} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
    text: { color: colors.textMuted, flexShrink: 1 },
  }),
);
