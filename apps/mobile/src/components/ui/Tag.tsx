import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { makeStyles, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

interface TagProps {
  label: string;
  icon: SymbolViewProps['name'];
  /** 'secondary' (marigold) for good news ("Loop closed"); 'muted' for a quiet state ("Earned nothing"). */
  tone?: 'secondary' | 'muted';
}

/** A small pill naming a state: icon plus words, so it never relies on colour alone. */
export function Tag({ label, icon, tone = 'secondary' }: TagProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const ink = tone === 'secondary' ? colors.onSecondary : colors.text;
  return (
    <View style={[styles.tag, tone === 'secondary' ? styles.secondary : styles.muted]}>
      <Icon name={icon} size={16} tintColor={ink} />
      <AppText variant="labelStrong" style={{ color: ink }}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    tag: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xxs,
      borderRadius: radius.full,
      borderWidth: 1,
    },
    secondary: { borderColor: colors.secondaryText, backgroundColor: colors.secondary },
    muted: { borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised },
  }),
);
