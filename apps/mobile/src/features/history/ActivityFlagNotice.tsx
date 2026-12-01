import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { flagReason, type ActivityFlag } from '@/features/activity/activityFlags';

/** Why parts of a flagged activity earned nothing (anti-cheat), one sentence per reason. Nothing when unflagged. */
export function ActivityFlagNotice({ flags }: { flags: readonly ActivityFlag[] }) {
  const { colors } = useTheme();
  if (flags.length === 0) return null;
  const text = { color: colors.text };

  return (
    <View style={[styles.box, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text accessibilityRole="header" style={[styles.title, text]}>
        Not all of it counted
      </Text>
      {flags.map((flag) => (
        <Text key={flag} style={[styles.reason, text]}>
          {flagReason(flag)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 6,
    padding: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 17, fontWeight: '600' },
  reason: { fontSize: 15, lineHeight: 21 },
});
