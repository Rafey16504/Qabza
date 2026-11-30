import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';

import { LocationRationale } from './LocationRationale';
import { QabzaMap } from './QabzaMap';
import { RecenterButton } from './RecenterButton';
import { useLocationAccess } from './useLocationAccess';

const buttonGapPt = 16;
// Leaves the attribution row (bottom left, ~32pt tall) clear under the button.
const attributionRowPt = 40;
const buttonSizePt = 56;

export function MapScreen() {
  const { access, request, openSettings } = useLocationAccess();
  const insets = useSafeAreaInsets();
  const [following, setFollowing] = useState(true);
  // "Not now" shows the map without the player; the recenter button brings the rationale back.
  const [declined, setDeclined] = useState(false);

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
      />
      <View style={[styles.controls, { bottom: insets.bottom + attributionRowPt }]}>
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
});
