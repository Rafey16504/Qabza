import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { TerritoryCard } from '@/features/territory/TerritoryCard';
import type { Territory } from '@/features/territory/territoryApi';
import { useTerritories } from '@/features/territory/useTerritories';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

import { LocationRationale } from './LocationRationale';
import { QabzaMap } from './QabzaMap';
import { RecenterButton, recenterButtonSizePt } from './RecenterButton';
import type { MapViewport } from './types';
import { useLocationAccess } from './useLocationAccess';

const buttonGapPt = spacing.lg;
// Leaves the attribution row (bottom left, ~32pt tall) clear under the button.
const attributionRowPt = 40;
// Room for the territory card under the recenter button.
const cardClearancePt = 88;
const noticeTopPt = spacing.md;
// The map compass sits 8 pt from the top-right corner and is about 40 pt wide.
const compassClearPt = 56;

export function MapScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { access, request, openSettings } = useLocationAccess();
  const insets = useSafeAreaInsets();
  const [following, setFollowing] = useState(true);
  // "Not now" shows the map without the player; the recenter button brings the rationale back.
  const [declined, setDeclined] = useState(false);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const { territories, zoomedOut, failed } = useTerritories(viewport);
  // A copy, so the card keeps showing what was tapped while shapes refetch.
  const [selected, setSelected] = useState<Territory | null>(null);

  if (access === 'checking') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} accessibilityLabel="Loading map" />
      </View>
    );
  }

  if (access !== 'granted' && !declined) {
    return (
      <LocationRationale
        blocked={access === 'blocked'}
        onAllow={() => void request()}
        onOpenSettings={() => void openSettings()}
        onNotNow={() => {
          setDeclined(true);
        }}
      />
    );
  }

  const located = access === 'granted';
  return (
    <View style={styles.flex}>
      <QabzaMap
        showUserLocation={located}
        following={following}
        onFollowingChange={setFollowing}
        topInset={insets.top}
        bottomInset={insets.bottom}
        territories={territories}
        onTerritoryPress={(key) => {
          setSelected(territories.find((t) => t.key === key) ?? null);
        }}
        onViewportChange={setViewport}
      />
      {(zoomedOut || failed) && (
        <View pointerEvents="none" style={[styles.noticeLane, { top: insets.top + noticeTopPt }]}>
          <View accessibilityLiveRegion="polite" style={styles.notice}>
            <AppText variant="labelStrong" style={styles.noticeText}>
              {zoomedOut
                ? 'Zoom in to see territory'
                : "Couldn't load territory. Move the map to retry."}
            </AppText>
          </View>
        </View>
      )}
      {selected && (
        <View style={[styles.card, { bottom: insets.bottom + attributionRowPt }]}>
          <TerritoryCard
            territory={selected}
            onClose={() => {
              setSelected(null);
            }}
          />
        </View>
      )}
      <View
        style={[
          styles.controls,
          { bottom: insets.bottom + attributionRowPt + (selected ? cardClearancePt : 0) },
        ]}
      >
        <RecenterButton
          active={located && following}
          onPress={() => {
            if (located) setFollowing(true);
            else setDeclined(false);
          }}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    flex: { flex: 1 },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
    },
    controls: { position: 'absolute', right: buttonGapPt, width: recenterButtonSizePt },
    card: { position: 'absolute', left: buttonGapPt, right: buttonGapPt },
    // Clear of the compass on both sides, so large text wraps instead of running under it.
    noticeLane: {
      position: 'absolute',
      left: compassClearPt,
      right: compassClearPt,
      alignItems: 'center',
    },
    noticeText: { textAlign: 'center' },
    notice: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.full,
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
  }),
);
