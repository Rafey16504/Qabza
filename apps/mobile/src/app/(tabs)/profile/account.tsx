import { useTheme } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { AccountActions } from '@/features/auth/AccountActions';

export default function AccountRoute() {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.intro, { color: colors.text }]}>
        Deleting your account removes your activities, trails and territory for good.
      </Text>
      <AccountActions />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, padding: 24 },
  intro: { fontSize: 17, lineHeight: 24 },
});
