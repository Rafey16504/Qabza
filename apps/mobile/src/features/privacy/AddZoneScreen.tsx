import { privacyZoneInputSchema } from '@qabza/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { TextField } from '@/components/ui/TextField';
import { centerOf } from '@/features/map/circle';
import { QabzaMap } from '@/features/map/QabzaMap';
import type { MapViewport, MapZone } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { makeStyles, spacing } from '@/theme';

import { addZone, privacyErrorMessage } from './privacyApi';
import { RadiusPicker } from './RadiusPicker';
import { usePrivacyZones } from './usePrivacyZones';

const defaultRadiusM = 200;

/** Place a new zone: the circle sits at the middle of the map; move the map under it, pick a size, save. */
export function AddZoneScreen() {
  const styles = useStyles();
  const { access } = useLocationAccess();
  const located = access === 'granted';
  const [following, setFollowing] = useState(true);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [radiusM, setRadiusM] = useState(defaultRadiusM);
  const [label, setLabel] = useState('');
  const [labelError, setLabelError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { state } = usePrivacyZones();

  const center = useMemo(() => (viewport ? centerOf(viewport) : null), [viewport]);
  const zones = useMemo<MapZone[]>(() => {
    const existing = state.status === 'ready' ? state.zones : [];
    const shown: MapZone[] = existing.map((z) => ({
      key: z.id,
      center: z.center,
      radiusM: z.radiusM,
    }));
    return center ? [...shown, { key: 'draft', center, radiusM, draft: true }] : shown;
  }, [state, center, radiusM]);

  const save = async () => {
    if (!center) return;
    setSaving(true);
    try {
      await addZone(supabase, { lat: center.latitude, lng: center.longitude, radiusM, label });
      router.back();
    } catch (caught) {
      logCode('Privacy zone add failed', caught);
      setError(privacyErrorMessage(caught));
      setSaving(false);
    }
  };

  const confirmSave = () => {
    setError(null);
    const parsed = privacyZoneInputSchema.shape.label.safeParse(label);
    setLabelError(parsed.success ? null : (parsed.error.issues[0]?.message ?? 'Check the name.'));
    if (!parsed.success || !center) return;
    Alert.alert(
      'Add this privacy zone?',
      'Your stored routes inside the circle are removed and the territory you hold there is released. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add zone', onPress: () => void save() },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, styles.screen]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.map}>
        <QabzaMap
          showUserLocation={located}
          following={located && following}
          onFollowingChange={setFollowing}
          zones={zones}
          onViewportChange={setViewport}
        />
        <View pointerEvents="none" style={styles.crosshair}>
          <View style={styles.dot} />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.panel} keyboardShouldPersistTaps="handled">
        <RadiusPicker value={radiusM} onChange={setRadiusM} />
        <TextField
          label="Name (optional)"
          hint="Only you see it, e.g. Home."
          value={label}
          onChangeText={setLabel}
          error={labelError}
          autoCapitalize="words"
          returnKeyType="done"
        />
        <FormError message={error} />
        <Button
          label="Add zone here"
          accessibilityHint="Asks you to confirm, then adds a privacy zone at the middle of the map."
          busy={saving}
          disabled={saving || !center}
          onPress={confirmSave}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(({ colors, mapColors }) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { backgroundColor: colors.background },
    map: { flex: 1, minHeight: 240 },
    crosshair: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // The zone's centre: trail-coloured ring on its casing, visible on every basemap fill.
    dot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 3,
      borderColor: mapColors.trail,
      backgroundColor: mapColors.trailCasing,
    },
    panel: { gap: spacing.lg, padding: spacing.lg, paddingBottom: spacing.xxl },
  }),
);
