import { privacyZoneLimits, rawTrailRetentionDays } from '@qabza/shared';
import { router, useTheme } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { ExportDataButton } from './ExportDataButton';
import { deleteZone, privacyErrorMessage, type PrivacyZone } from './privacyApi';
import { usePrivacyZones } from './usePrivacyZones';
import { zoneName } from './zoneFormat';
import { ZoneRow } from './ZoneRow';

/** Privacy zones and the player's data: what is kept, export, and where deleting lives. */
export function PrivacyScreen() {
  const { colors } = useTheme();
  const { state, reload } = usePrivacyZones();
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const text = { color: colors.text };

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
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text accessibilityRole="header" style={[styles.heading, text]}>
        Privacy zones
      </Text>
      <Text style={[styles.body, text]}>
        Mark places like your home. Inside a zone nothing you record is stored and you earn no
        territory, so your map never points to it. Adding a zone also removes the routes and the
        territory you already have inside it.
      </Text>
      {state.status === 'loading' ? (
        <ActivityIndicator accessibilityLabel="Loading your privacy zones" />
      ) : state.status === 'error' ? (
        <>
          <FormError message="Couldn't load your privacy zones." />
          <Button label="Try again" variant="secondary" onPress={reload} />
        </>
      ) : (
        <View style={styles.list}>
          {zones.length === 0 ? (
            <Text style={[styles.body, text]}>You have no privacy zones yet.</Text>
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
            <Text style={[styles.note, text]}>
              You can have up to {privacyZoneLimits.maxZones} zones. Remove one to add another.
            </Text>
          ) : null}
        </View>
      )}

      <Text accessibilityRole="header" style={[styles.heading, styles.section, text]}>
        Your data
      </Text>
      <Text style={[styles.body, text]}>
        Each activity keeps a simplified route for your history. The full GPS detail (every location
        with its time) is deleted {rawTrailRetentionDays} days after the activity. Only you can see
        either.
      </Text>
      <ExportDataButton />
      <Text style={[styles.note, text]}>
        To delete everything, use Delete account on the Account screen.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, padding: 24, paddingBottom: 40 },
  heading: { fontSize: 22, fontWeight: '700' },
  section: { marginTop: 16 },
  body: { fontSize: 17, lineHeight: 24 },
  note: { fontSize: 15, lineHeight: 21, opacity: 0.75 },
  list: { gap: 12 },
});
