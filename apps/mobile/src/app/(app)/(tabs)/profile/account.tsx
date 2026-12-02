import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { AccountActions } from '@/features/auth/AccountActions';
import { LanguagePicker } from '@/features/language/LanguagePicker';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

export default function AccountRoute() {
  const styles = useStyles();
  const t = useStrings();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <LanguagePicker />
      <Button
        label={t.account.tourButton}
        variant="secondary"
        onPress={() => {
          router.push('/tour');
        }}
      />
      <Button
        label={t.account.notificationsButton}
        variant="secondary"
        onPress={() => {
          router.push('/notifications/settings');
        }}
      />
      <Button
        label={t.account.privacyButton}
        variant="secondary"
        onPress={() => {
          router.push('/profile/privacy');
        }}
      />
      {process.env.EXPO_OS === 'android' && (
        <Button
          label={t.account.batteryButton}
          variant="secondary"
          onPress={() => {
            router.push('/profile/battery');
          }}
        />
      )}
      {process.env.EXPO_OS === 'android' && (
        <Button
          label={t.account.syncButton}
          variant="secondary"
          onPress={() => {
            router.push('/profile/watch-sync');
          }}
        />
      )}
      <AppText style={styles.intro}>{t.account.deleteNote}</AppText>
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
