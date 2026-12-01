import { Linking, Platform, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { BulletList } from '@/components/ui/BulletList';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { makeStyles, spacing } from '@/theme';

import { batteryVendorFor, guidesFor, type BatteryGuide } from './batteryGuide';

const vendor =
  Platform.OS === 'android'
    ? batteryVendorFor(Platform.constants.Manufacturer, Platform.constants.Brand)
    : 'other';

const open = (url: string) => {
  Linking.openURL(url).catch((caught: unknown) => {
    logCode('Battery guide link failed', caught);
  });
};

/** How to stop the phone's battery saver from ending an activity with the screen off (Android makers differ). */
export function BatteryGuideScreen() {
  const styles = useStyles();
  const t = useStrings();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <AppText style={styles.muted}>{t.battery.intro}</AppText>
      <Button
        label={t.battery.openSettings}
        onPress={() => {
          Linking.openSettings().catch((caught: unknown) => {
            logCode('Open app settings failed', caught);
          });
        }}
      />
      {guidesFor(vendor).map((guide, index) => (
        <GuideCard key={guide.vendor} guide={guide} yours={index === 0 && vendor !== 'other'} />
      ))}
    </ScrollView>
  );
}

function GuideCard({ guide, yours }: { guide: BatteryGuide; yours: boolean }) {
  const styles = useStyles();
  const t = useStrings();
  return (
    <Card style={styles.card}>
      {yours && <AppText variant="overline">{t.battery.yourPhone}</AppText>}
      <AppText variant="heading" accessibilityRole="header">
        {guide.brands ?? t.battery.otherPhones}
      </AppText>
      <BulletList items={t.battery.steps[guide.vendor]} />
      <Button
        label={t.battery.more}
        variant="secondary"
        accessibilityHint={t.battery.moreHint}
        onPress={() => {
          open(guide.url);
        }}
      />
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.xl, padding: spacing.xl },
    muted: { color: colors.textMuted },
    card: { gap: spacing.md },
  }),
);
