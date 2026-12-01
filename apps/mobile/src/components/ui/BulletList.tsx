import { StyleSheet, View } from 'react-native';

import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';

/** Short reasons, one per line, with a magenta marker (decorative; screen readers read the sentences). */
export function BulletList({ items }: { items: readonly string[] }) {
  const styles = useStyles();
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item} style={styles.item}>
          <View accessible={false} style={styles.bullet} />
          <AppText style={styles.text}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

const bulletPt = 6;

const useStyles = makeStyles(({ colors, type }) =>
  StyleSheet.create({
    list: { gap: spacing.lg },
    item: { flexDirection: 'row', gap: spacing.md },
    // Centred on the first line of body text.
    bullet: {
      width: bulletPt,
      height: bulletPt,
      borderRadius: bulletPt / 2,
      marginTop: (type.body.lineHeight - bulletPt) / 2,
      backgroundColor: colors.accent,
    },
    text: { flex: 1 },
  }),
);
