import type { SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { makeStyles, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

interface SectionHeaderProps {
  title: string;
  /** One line under the title saying what the section is for. */
  intro?: string;
  icon?: SymbolViewProps['name'];
  /** A control at the end of the title row (a filter pill, "Dismiss all"). */
  trailing?: ReactNode;
}

/** A section's icon, heading and one-line intro, as on Me → Progress and Inbox. */
export function SectionHeader({ title, intro, icon, trailing }: SectionHeaderProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {icon ? <Icon name={icon} size={24} tintColor={colors.text} /> : null}
        <AppText variant="title" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        {trailing}
      </View>
      {intro ? <AppText variant="label">{intro}</AppText> : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    wrap: { gap: spacing.xs },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    title: { flex: 1 },
  }),
);
