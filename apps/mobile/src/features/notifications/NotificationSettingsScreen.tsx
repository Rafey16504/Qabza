import { Linking, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import type { NotificationSettings } from './notificationsApi';
import { pushDelivery } from './pushClient';
import { useNotificationSettings } from './useNotificationSettings';

const rows: (keyof NotificationSettings)[] = ['territoryTaken', 'captureReady', 'progress'];

/** Account → Notifications: one switch per push type and one for quiet hours, all off until the player turns one on. */
export function NotificationSettingsScreen() {
  const styles = useStyles();
  const t = useStrings();
  const n = t.notifications;
  const { preferences, loadFailed, reload, saving, notice, change, changeQuietHours } =
    useNotificationSettings();
  const noticeText =
    notice === 'blocked'
      ? n.blocked
      : notice === 'unavailable'
        ? n.unavailable
        : notice === 'saveFailed'
          ? n.saveFailed
          : null;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <AppText>{n.settingsIntro}</AppText>
      {pushDelivery === 'local' && <AppText variant="caption">{n.localOnly}</AppText>}
      <LoadProblem failed={loadFailed} message={n.settingsLoadFailed} onRetry={reload} />
      {preferences !== null &&
        rows.map((key) => (
          <ToggleRow
            key={key}
            label={n.choices[key]}
            body={n.choices[`${key}Body`]}
            value={preferences.types[key]}
            disabled={saving}
            onChange={(value) => {
              change(key, value);
            }}
          />
        ))}
      {preferences !== null && (
        <ToggleRow
          label={n.quietHours}
          body={pushDelivery === 'local' ? n.quietHoursBodyLocal : n.quietHoursBody}
          value={preferences.quietHours}
          disabled={saving}
          onChange={changeQuietHours}
        />
      )}
      <FormError message={noticeText} />
      {notice === 'blocked' && (
        <Button
          label={n.openSettings}
          variant="secondary"
          onPress={() => void Linking.openSettings()}
        />
      )}
      <AppText variant="caption">{n.privacyNote}</AppText>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.lg, padding: spacing.xl },
  }),
);
