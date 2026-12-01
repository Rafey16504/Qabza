import { privacyZoneLimits, rawTrailRetentionDays } from '@qabza/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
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
      setError(privacyErrorMessage(caught));
    } finally {
      setRemoving(null);
    }
  };

  const confirmRemove = (zone: PrivacyZone, name: string) => {
    Alert.alert(
      `Remove ${name}?`,
      'New activities will be stored and earn territory there again. What the zone already removed stays removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => void remove(zone) },
      ],
    );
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
        Privacy zones
      </AppText>
      <AppText style={styles.body}>
        Mark places like your home. Inside a zone nothing you record is stored and you earn no
        territory, so your map never points to it. Adding a zone also removes the routes and the
        territory you already have inside it.
      </AppText>
      {state.status === 'loading' ? (
        <ActivityIndicator color={colors.accent} accessibilityLabel="Loading your privacy zones" />
      ) : state.status === 'error' ? (
        <>
          <FormError message="Couldn't load your privacy zones." />
          <Button label="Try again" variant="secondary" onPress={reload} />
        </>
      ) : (
        <View style={styles.list}>
          {zones.length === 0 ? (
            <AppText style={styles.body}>You have no privacy zones yet.</AppText>
          ) : (
            zones.map((zone, index) => {
              const name = zoneName(zone.label, index);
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
            label="Add a privacy zone"
            disabled={full}
            onPress={() => {
              router.push('/profile/privacy-zone');
            }}
          />
          {full ? (
            <AppText variant="label">
              You can have up to {privacyZoneLimits.maxZones} zones. Remove one to add another.
            </AppText>
          ) : null}
        </View>
      )}

      <AppText variant="title" accessibilityRole="header" style={styles.section}>
        Your data
      </AppText>
      <AppText style={styles.body}>
        Each activity keeps a simplified route for your history. The full GPS detail (every location
        with its time) is deleted {rawTrailRetentionDays} days after the activity. Only you can see
        either.
      </AppText>
      <ExportDataButton />
      <AppText variant="label">
        To delete everything, use Delete account on the Account screen.
      </AppText>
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
