import type { ActivityType } from '@qabza/shared';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocationRationale } from '@/features/map/LocationRationale';
import { QabzaMap } from '@/features/map/QabzaMap';
import { RecenterButton } from '@/features/map/RecenterButton';
import type { MapPlannedRoute } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useFollowedRoute } from '@/features/routes/followedRoute';
import { makeStyles, radius, spacing } from '@/theme';

import { ActivityControls } from './ActivityControls';
import { useActivity } from './activityContext';
import { BackgroundRationale } from './BackgroundRationale';
import { GpsLostBanner } from './GpsLostBanner';
import { KeepScreenAwake } from './KeepScreenAwake';
import { MotionRationale } from './MotionRationale';
import { requestMotionAccess } from './motionSensor';
import { recorderEngine } from './recorder';
import { useRecordOptions, writeMotionAsked } from './recordOptions';
import { SaveActivityScreen } from './SaveActivityScreen';
import { StartCountdown } from './StartCountdown';
import { StartMovingChip } from './StartMovingChip';
import { useStartFlow } from './useStartFlow';

const edgePt = spacing.lg;
/** The panel's rounded top overlaps the map by this much; the map's logo and attribution sit above it. */
const panelOverlapPt = 24;

/** What Start is waiting on before recording begins: a one-time rationale, or the countdown. */
/**
 * Record tab: live map with the trail on top, glanceable stats and big controls below. Start runs location → the
 * one-time background and motion rationales → the optional countdown → recording; the save screen replaces the tab.
 */
export function RecordScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const recorder = useActivity();
  const { access, request, openSettings } = useLocationAccess();
  const [following, setFollowing] = useState(true);
  const [showLocationRationale, setShowLocationRationale] = useState(false);
  const options = useRecordOptions();
  const followed = useFollowedRoute();
  // The followed route sits under the live trail: a guide, not turn-by-turn.
  const planned = useMemo<MapPlannedRoute[] | undefined>(
    () => (followed ? [{ key: followed.id, lines: followed.lines, selected: true }] : undefined),
    [followed],
  );
  const located = access === 'granted';
  const { pending, asking, setAsking, begin, cancel, continueStart } = useStartFlow(
    options.countdown,
    (type) => void recorder.start(type),
  );

  const onStart = (type: ActivityType) => {
    if (!located) {
      setShowLocationRationale(true);
      return;
    }
    void continueStart(type, 'location');
  };

  if (recorder.phase === 'reviewing') return <SaveActivityScreen />;

  if (pending?.step === 'background') {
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
              void continueStart(pending.type, 'background');
            });
        }}
        onNotNow={() => void continueStart(pending.type, 'background')}
      />
    );
  }

  if (pending?.step === 'motion') {
    return (
      <MotionRationale
        busy={asking}
        onContinue={() => {
          setAsking(true);
          void writeMotionAsked()
            .then(requestMotionAccess)
            .finally(() => {
              setAsking(false);
              void continueStart(pending.type, 'motion');
            });
        }}
        onNotNow={() => {
          void writeMotionAsked().finally(() => void continueStart(pending.type, 'motion'));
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
  const recording = recorder.phase === 'active' && recorder.activity?.status === 'recording';
  return (
    <View style={styles.flex}>
      {recording && options.keepAwake && <KeepScreenAwake />}
      <View style={styles.flex}>
        <QabzaMap
          showUserLocation={located}
          following={following}
          onFollowingChange={setFollowing}
          topInset={insets.top}
          bottomInset={panelOverlapPt}
          trail={trail}
          plannedRoutes={planned}
        />
        {recorder.gpsLost && (
          <View style={[styles.banner, { top: insets.top + edgePt }]}>
            <GpsLostBanner />
          </View>
        )}
        {recorder.stationary && (
          <View style={[styles.banner, { top: insets.top + edgePt }]}>
            <StartMovingChip />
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
      {pending?.step === 'countdown' && (
        <StartCountdown
          onDone={() => {
            begin(pending.type);
          }}
          onCancel={cancel}
        />
      )}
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
