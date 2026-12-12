import { ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { ReleaseCard } from './ReleaseCard';
import { releases } from './releases';
import { bundleLabel } from './bundle';
import { runningBuild } from './runningBuild';

/** Which version and update this phone runs (selectable, for bug reports), then every version's notes, newest first. */
export function AppVersionScreen() {
  const styles = useStyles();
  const t = useStrings();
  const { version, bundle } = runningBuild();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Card>
        <AppText variant="overline">{t.appVersion.onThisPhone}</AppText>
        {version !== null && (
          <AppText selectable variant="bodyStrong">
            {t.appVersion.version(version)}
          </AppText>
        )}
        <AppText selectable variant="label">
          {bundleLabel(bundle, t.appVersion)}
        </AppText>
      </Card>
      <AppText style={styles.intro}>{t.appVersion.intro}</AppText>
      {releases.map((release) => (
        <ReleaseCard
          key={release.version}
          release={release}
          running={release.version === version}
        />
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.lg, padding: spacing.xl },
    intro: { color: colors.textMuted },
  }),
);
