import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { AccountActions } from '@/features/auth/AccountActions';
import { makeStyles, spacing } from '@/theme';

export default function AccountRoute() {
  const styles = useStyles();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Button
        label="Privacy zones and your data"
        variant="secondary"
        onPress={() => {
          router.push('/profile/privacy');
        }}
      />
      {process.env.EXPO_OS === 'android' && (
        <Button
          label="Keep recording with the screen off"
          variant="secondary"
          onPress={() => {
            router.push('/profile/battery');
          }}
        />
      )}
      <AppText style={styles.intro}>
        Deleting your account removes your activities, trails and territory for good.
      </AppText>
      <AccountActions />
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.xl, padding: spacing.xl },
    intro: { color: colors.textMuted },
  }),
);
