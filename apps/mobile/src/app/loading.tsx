import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

// Shown briefly while a signed-in player's profile loads.
export default function LoadingScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <ActivityIndicator
        size="large"
        color={colors.accent}
        accessibilityLabel="Loading your profile"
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
