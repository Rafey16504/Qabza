import { useTheme } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

// Shown briefly while a signed-in player's profile loads.
export default function LoadingScreen() {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" accessibilityLabel="Loading your profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
