import type { ActivityType } from '@qabza/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocationRationale } from '@/features/map/LocationRationale';
import { QabzaMap } from '@/features/map/QabzaMap';
import { RecenterButton } from '@/features/map/RecenterButton';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { makeStyles, radius, spacing } from '@/theme';

import { ActivityControls } from './ActivityControls';
import { useActivity } from './activityContext';
import { BackgroundRationale } from './BackgroundRationale';
import { GpsLostBanner } from './GpsLostBanner';
import { recorderEngine } from './recorder';

const edgePt = spacing.lg;
/** The panel's rounded top overlaps the map by this much; the map's logo and attribution sit above it. */
const panelOverlapPt = 24;

/** Record tab: live map with the trail on top, glanceable stats and big controls below. */
export function RecordScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const recorder = useActivity();
  const { access, request, openSettings } = useLocationAccess();
  const [following, setFollowing] = useState(true);
  const [showLocationRationale, setShowLocationRationale] = useState(false);
  // The type waiting on the one-time background rationale, if it's showing.
  const [pendingType, setPendingType] = useState<ActivityType | null>(null);
  const [asking, setAsking] = useState(false);
  const located = access === 'granted';

  const begin = (type: ActivityType) => {
    setPendingType(null);
    void recorder.start(type);
  };

  const onStart = (type: ActivityType) => {
    if (!located) {
      setShowLocationRationale(true);
      return;
    }
    void recorderEngine
      .getBackgroundAccess()
      .then((background) => {
        if (background === 'undetermined') setPendingType(type);
        else begin(type);
      })
      .catch(() => {
        begin(type);
      });
  };

  if (pendingType !== null) {
    return (
      <BackgroundRationale
        busy={asking}
        onContinue={() => {
          setAsking(true);
          void recorderEngine
            .requestBackgroundAccess()
            .catch(() => 'denied' as const)
            .finally(() => {
              setAsking(false);
              begin(pendingType);
            });
        }}
        onNotNow={() => {
          begin(pendingType);
        }}
      />
    );
  }

  if (showLocationRationale && !located) {
    return (
      <LocationRationale
        blocked={access === 'blocked'}
        onAllow={() => void request()}
        onOpenSettings={() => void openSettings()}
        onNotNow={() => {
          setShowLocationRationale(false);
        }}
      />
    );
  }

  const trail = recorder.points.map((p) => ({ latitude: p.lat, longitude: p.lng }));
  return (
    <View style={styles.flex}>
      <View style={styles.flex}>
        <QabzaMap
          showUserLocation={located}
          following={following}
          onFollowingChange={setFollowing}
          topInset={insets.top}
          bottomInset={panelOverlapPt}
          trail={trail}
        />
        {recorder.gpsLost && (
          <View style={[styles.banner, { top: insets.top + edgePt }]}>
            <GpsLostBanner />
          </View>
        )}
        <View style={styles.recenter}>
          <RecenterButton
            active={located && following}
            onPress={() => {
              if (located) setFollowing(true);
              else setShowLocationRationale(true);
            }}
          />
        </View>
      </View>
      <View style={styles.panel}>
        <ActivityControls onStart={onStart} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    flex: { flex: 1 },
    banner: { position: 'absolute', start: edgePt, end: edgePt },
    // Above the attribution row (~32pt tall) and the panel's overlap; the end edge (left in Urdu).
    recenter: { position: 'absolute', end: edgePt, bottom: 40 + panelOverlapPt },
    panel: {
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xl,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopStartRadius: radius.xl + spacing.xs,
      borderTopEndRadius: radius.xl + spacing.xs,
      borderCurve: 'continuous',
      marginTop: -panelOverlapPt,
    },
  }),
);
