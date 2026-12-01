import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { flagReason, type ActivityFlag } from '@/features/activity/activityFlags';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

/** Why parts of a flagged activity earned nothing (anti-cheat), one sentence per reason. Nothing when unflagged. */
export function ActivityFlagNotice({ flags }: { flags: readonly ActivityFlag[] }) {
  const styles = useStyles();
  const t = useStrings();
  if (flags.length === 0) return null;

  return (
    <Card style={styles.box}>
      <AppText variant="bodyStrong" accessibilityRole="header">
        {t.flags.noticeTitle}
      </AppText>
      {flags.map((flag) => (
        <AppText key={flag} variant="label">
          {flagReason(flag, t)}
        </AppText>
      ))}
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    // A warning edge on the start side (right in Urdu), with the heading saying why: never colour alone.
    box: { gap: spacing.sm, borderStartWidth: 4, borderStartColor: colors.warning },
  }),
);
