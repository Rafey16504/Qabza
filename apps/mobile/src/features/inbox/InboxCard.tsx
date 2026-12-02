import type { SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { cardStyle } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Tag } from '@/components/ui/Tag';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

export interface InboxStat {
  label: string;
  value: string;
  unit?: string;
}

interface InboxCardProps {
  title: string;
  date: string;
  tag: { label: string; icon: SymbolViewProps['name'] };
  /** Why it's here, in a sentence or two. */
  reasons: readonly string[];
  stats?: readonly InboxStat[];
  /** Opens the activity; the card's text becomes one button. */
  onOpen?: { hint: string; onPress: () => void };
  /** The ✕ in the corner, with what a screen reader says for it. */
  onDismiss?: { label: string; onPress: () => void };
  /** Actions under the card's text (Upload now). */
  children?: ReactNode;
}

/** One inbox entry: what and when with a state tag and ✕, why, then its numbers along the bottom. */
export function InboxCard({
  title,
  date,
  tag,
  reasons,
  stats,
  onOpen,
  onDismiss,
  children,
}: InboxCardProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const basis = useScaledBasis(72);
  const spoken = [`${title}, ${date}. ${tag.label}.`, ...reasons].join(' ');

  const body = (
    <>
      <View style={styles.titleBlock}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="label">{date}</AppText>
      </View>
      <Tag tone="muted" label={tag.label} icon={tag.icon} />
      {reasons.map((reason) => (
        <AppText key={reason} variant="label">
          {reason}
        </AppText>
      ))}
    </>
  );

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        {onOpen ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={spoken}
            accessibilityHint={onOpen.hint}
            onPress={onOpen.onPress}
            layoutStyle={styles.grow}
            style={styles.text}
          >
            {body}
          </PressableScale>
        ) : (
          <View accessible accessibilityLabel={spoken} style={[styles.grow, styles.text]}>
            {body}
          </View>
        )}
        {onDismiss ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={onDismiss.label}
            hitSlop={spacing.xs}
            onPress={onDismiss.onPress}
            style={styles.dismiss}
          >
            <Icon name={{ ios: 'xmark', android: 'close' }} size={20} tintColor={colors.text} />
          </PressableScale>
        ) : null}
      </View>
      {stats && stats.length > 0 ? (
        <View style={styles.stats}>
          {stats.map((stat) => (
            <View
              key={stat.label}
              accessible
              accessibilityLabel={`${stat.label}: ${[stat.value, stat.unit].filter(Boolean).join(' ')}`}
              style={[styles.stat, basis]}
            >
              <AppText variant="overline">{stat.label}</AppText>
              <View style={styles.valueRow}>
                <AppText variant="metric" style={styles.value}>
                  {stat.value}
                </AppText>
                {stat.unit ? <AppText variant="metricUnit">{stat.unit}</AppText> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { ...cardStyle(colors), gap: spacing.md },
    top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    grow: { flex: 1 },
    text: { gap: spacing.sm, minHeight: touch.min },
    titleBlock: { gap: spacing.xxs },
    dismiss: {
      width: touch.min,
      height: touch.min,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.full,
      backgroundColor: colors.surfaceRaised,
    },
    stats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: spacing.sm,
      columnGap: spacing.lg,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    stat: { flexGrow: 1, gap: spacing.xxs },
    valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs },
    value: { fontVariant: ['tabular-nums'] },
  }),
);
