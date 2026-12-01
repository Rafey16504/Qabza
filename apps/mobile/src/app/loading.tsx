import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useStrings } from '@/i18n';
import { makeStyles, useTheme } from '@/theme';

// Shown briefly while a signed-in player's profile loads.
export default function LoadingScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  return (
    <View style={styles.container}>
      <ActivityIndicator
        size="large"
        color={colors.accent}
        accessibilityLabel={t.auth.loadingProfile}
      />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
    },
  }),
);
