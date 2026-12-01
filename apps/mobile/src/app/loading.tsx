import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

// Shown briefly while a signed-in player's profile loads.
export default function LoadingScreen() {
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
