import { privacyZoneLimits, rawTrailRetentionDays } from '@qabza/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { FeedPublicToggle } from '@/features/social/FeedPublicToggle';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ExportDataButton } from './ExportDataButton';
import { deleteZone, privacyErrorMessage, type PrivacyZone } from './privacyApi';
import { usePrivacyZones } from './usePrivacyZones';
import { zoneName } from './zoneFormat';
import { ZoneRow } from './ZoneRow';

/** Privacy zones and the player's data: what is kept, export, and where deleting lives. */
export function PrivacyScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const { state, reload } = usePrivacyZones();
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = async (zone: PrivacyZone) => {
    setError(null);
    setRemoving(zone.id);
    try {
      await deleteZone(supabase, zone.id);
      reload();
    } catch (caught) {
      logCode('Privacy zone delete failed', caught);
      setError(privacyErrorMessage(caught, t));
    } finally {
      setRemoving(null);
    }
  };

  const confirmRemove = (zone: PrivacyZone, name: string) => {
    Alert.alert(t.privacy.removeTitle(name), t.privacy.removeBody, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.common.remove, style: 'destructive', onPress: () => void remove(zone) },
    ]);
  };

  const zones = state.status === 'ready' ? state.zones : [];
  const full = zones.length >= privacyZoneLimits.maxZones;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <AppText variant="title" accessibilityRole="header">
        {t.privacy.zonesTitle}
      </AppText>
      <AppText style={styles.body}>{t.privacy.zonesBody}</AppText>
      {state.status === 'loading' ? (
        <ActivityIndicator color={colors.accent} accessibilityLabel={t.privacy.loading} />
      ) : state.status === 'error' ? (
        <>
          <LoadProblem failed message={t.privacy.loadFailed} onRetry={reload} />
        </>
      ) : (
        <View style={styles.list}>
          {zones.length === 0 ? (
            <AppText style={styles.body}>{t.privacy.none}</AppText>
          ) : (
            zones.map((zone, index) => {
              const name = zoneName(zone.label, index, t);
              return (
                <ZoneRow
                  key={zone.id}
                  name={name}
                  radiusM={zone.radiusM}
                  busy={removing === zone.id}
                  disabled={removing !== null}
                  onRemove={() => {
                    confirmRemove(zone, name);
                  }}
                />
              );
            })
          )}
          <FormError message={error} />
          <Button
            label={t.privacy.add}
            disabled={full}
            onPress={() => {
              router.push('/profile/privacy-zone');
            }}
          />
          {full ? (
            <AppText variant="label">{t.privacy.full(privacyZoneLimits.maxZones)}</AppText>
          ) : null}
        </View>
      )}

      <FeedPublicToggle />

      <AppText variant="title" accessibilityRole="header" style={styles.section}>
        {t.privacy.dataTitle}
      </AppText>
      <AppText style={styles.body}>{t.privacy.dataBody(rawTrailRetentionDays)}</AppText>
      <ExportDataButton />
      <AppText variant="label">{t.privacy.deleteNote}</AppText>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.lg, padding: spacing.xl, paddingBottom: spacing.xxxl },
    section: { marginTop: spacing.lg },
    body: { color: colors.textMuted },
    list: { gap: spacing.md },
  }),
);
