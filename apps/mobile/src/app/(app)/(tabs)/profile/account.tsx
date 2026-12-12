import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { VersionRow } from '@/features/app-version/VersionRow';
import { AccountActions } from '@/features/auth/AccountActions';
import { LanguagePicker } from '@/features/language/LanguagePicker';
import { useStrings } from '@/i18n';
import { canSendTestCrash, sendTestCrash } from '@/lib/telemetry';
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
      <Button
        label={t.account.batteryButton}
        variant="secondary"
        onPress={() => {
          router.push('/profile/battery');
        }}
      />
      <Button
        label={t.account.syncButton}
        variant="secondary"
        onPress={() => {
          router.push('/profile/watch-sync');
        }}
      />
      {canSendTestCrash && (
        <Button label={t.account.testCrashButton} variant="secondary" onPress={sendTestCrash} />
      )}
      <AppText style={styles.intro}>{t.account.deleteNote}</AppText>
      <AccountActions />
      <VersionRow />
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
