import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TerritoryCard } from '@/features/territory/TerritoryCard';
import type { Territory } from '@/features/territory/territoryApi';
import { useTerritories } from '@/features/territory/useTerritories';

import { LocationRationale } from './LocationRationale';
import { QabzaMap } from './QabzaMap';
import { RecenterButton } from './RecenterButton';
import type { MapViewport } from './types';
import { useLocationAccess } from './useLocationAccess';

const buttonGapPt = 16;
// Leaves the attribution row (bottom left, ~32pt tall) clear under the button.
const attributionRowPt = 40;
const buttonSizePt = 56;
// Room for the territory card under the recenter button.
const cardClearancePt = 88;
const noticeTopPt = 12;

export function MapScreen() {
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
        <ActivityIndicator accessibilityLabel="Loading map" />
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
        <View
          accessibilityLiveRegion="polite"
          pointerEvents="none"
          style={[styles.notice, { top: insets.top + noticeTopPt }]}
        >
          <Text style={styles.noticeText}>
            {zoomedOut
              ? 'Zoom in to see territory'
              : "Couldn't load territory. Move the map to retry."}
          </Text>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  controls: { position: 'absolute', right: buttonGapPt, width: buttonSizePt },
  card: { position: 'absolute', left: buttonGapPt, right: buttonGapPt },
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(27, 27, 31, 0.85)',
  },
  noticeText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});
