import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { BulletList } from '@/components/ui/BulletList';
import { cardStyle } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Tag } from '@/components/ui/Tag';
import { useStrings, type Strings } from '@/i18n';
import { makeStyles, spacing, touch, useTheme } from '@/theme';

import { releaseDay, type Release } from './releases';

interface ReleaseCardProps {
  release: Release;
  running: boolean;
}

function formatReleaseDate(date: string, dates: Strings['dates']): string {
  const { day, monthIndex, year } = releaseDay(date);
  return dates.otherYear(String(day), dates.months[monthIndex] ?? '', String(year));
}

/** One version: its number and date; tapped, its notes. The version on this phone is marked and starts open. */
export function ReleaseCard({ release, running }: ReleaseCardProps) {
  const styles = useStyles();
  const t = useStrings();
  const { colors } = useTheme();
  const [open, setOpen] = useState(running);
  const title = t.appVersion.version(release.version);
  const date = formatReleaseDate(release.date, t.dates);
  return (
    <View style={styles.card}>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={[title, date, running ? t.appVersion.onThisPhone : null]
          .filter((part) => part !== null)
          .join(', ')}
        accessibilityHint={open ? t.appVersion.hideNotes : t.appVersion.showNotes}
        style={styles.header}
        onPress={() => {
          setOpen((was) => !was);
        }}
      >
        <View style={styles.headerText}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="label">{date}</AppText>
          {running && (
            <Tag
              label={t.appVersion.onThisPhone}
              icon={{ ios: 'checkmark.circle', android: 'check_circle' }}
            />
          )}
        </View>
        <Icon
          name={
            open
              ? { ios: 'chevron.up', android: 'keyboard_arrow_up' }
              : { ios: 'chevron.down', android: 'keyboard_arrow_down' }
          }
          size={24}
          tintColor={colors.textMuted}
        />
      </PressableScale>
      {open && <BulletList items={t.appVersion.notes[release.version]} />}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { ...cardStyle(colors), gap: spacing.lg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.min,
    },
    headerText: { flex: 1, gap: spacing.xs },
  }),
);
