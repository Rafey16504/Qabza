import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AccessibilityInfo, BackHandler, Linking, Platform, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { Wordmark } from '@/components/ui/Wordmark';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { makeStyles } from '@/theme';

interface UpdateRequiredScreenProps {
  /** Store page for this platform; '' while Qabza isn't in the store. */
  storeUrl: string;
}

/**
 * Step 56: the only screen an out-of-date build shows. With a store link the button opens it; without one Android
 * closes the app and iOS (no allowed way to close itself) says to install the new build.
 */
export function UpdateRequiredScreen({ storeUrl }: UpdateRequiredScreenProps) {
  const t = useStrings();
  const styles = useStyles();

  useEffect(() => {
    // It can replace the app while it's open: hide the splash (SessionGate may never mount) and read it out first.
    SplashScreen.hide();
    AccessibilityInfo.announceForAccessibility(`${t.appUpdate.title}. ${t.appUpdate.body}`);
  }, [t]);

  const openStore = () => {
    Linking.openURL(storeUrl).catch((caught: unknown) => {
      logCode('Store link failed', caught);
    });
  };

  return (
    <FormScreen title={t.appUpdate.title} intro={t.appUpdate.body} header={<Wordmark />}>
      {storeUrl ? (
        <Button
          label={t.appUpdate.update}
          accessibilityHint={t.appUpdate.updateHint}
          onPress={openStore}
        />
      ) : Platform.OS === 'android' ? (
        <>
          <AppText style={styles.muted}>{t.appUpdate.installNewBuild}</AppText>
          <Button
            label={t.appUpdate.close}
            accessibilityHint={t.appUpdate.closeHint}
            onPress={() => {
              BackHandler.exitApp();
            }}
          />
        </>
      ) : (
        <AppText variant="heading">{t.appUpdate.installNewBuild}</AppText>
      )}
    </FormScreen>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    muted: { color: colors.textMuted },
  }),
);
