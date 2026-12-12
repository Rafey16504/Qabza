import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { cardStyle } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, touch } from '@/theme';

import { bundleLabel } from './bundle';
import { runningBuild } from './runningBuild';

/** Account's last row: "Version 0.9.1" and the update it runs, so a phone check needs no cable. Opens App version. */
export function VersionRow() {
  const styles = useStyles();
  const t = useStrings();
  const { version, bundle } = runningBuild();
  const lines = [
    version === null ? null : t.appVersion.version(version),
    bundleLabel(bundle, t.appVersion),
  ];
  const label = lines.filter((line) => line !== null).join(', ');
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t.appVersion.rowHint}
      style={styles.card}
      onPress={() => {
        router.push('/profile/app-version');
      }}
    >
      <AppText variant="overline">{t.appVersion.title}</AppText>
      {version !== null && <AppText variant="bodyStrong">{t.appVersion.version(version)}</AppText>}
      <AppText variant="label">{bundleLabel(bundle, t.appVersion)}</AppText>
      <AppText variant="caption">{t.appVersion.rowHint}</AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({ card: { ...cardStyle(colors), minHeight: touch.min } }),
);
