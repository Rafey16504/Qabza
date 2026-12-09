import type { ActivityType } from '@qabza/shared';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { BarButton } from '@/components/ui/BarButton';
import { MapPanel, mapPanelOverlapPt } from '@/components/ui/MapPanel';
import { TopBar } from '@/components/ui/TopBar';
import { useStrings } from '@/i18n';

import { LocationRationale } from '@/features/map/LocationRationale';
import { QabzaMap } from '@/features/map/QabzaMap';
import { RecenterButton } from '@/features/map/RecenterButton';
import type { MapPlannedRoute } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { requestPushPermission } from '@/features/notifications/pushClient';
import { useFollowedRoute } from '@/features/routes/followedRoute';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { ActivityControls } from './ActivityControls';
import { useActivity } from './activityContext';
import { BackgroundRationale } from './BackgroundRationale';
import { GpsLostBanner } from './GpsLostBanner';
import { KeepScreenAwake } from './KeepScreenAwake';
import { MotionRationale } from './MotionRationale';
import { NotificationRationale } from './NotificationRationale';
import { requestMotionAccess } from './motionSensor';
import { recorderEngine } from './recorder';
import { useRecordOptions, writeMotionAsked, writeNotificationsAsked } from './recordOptions';
import { SaveActivityScreen } from './SaveActivityScreen';
import { StartCountdown } from './StartCountdown';
import { LoopClosedChip } from './LoopClosedChip';
import { StartMovingChip } from './StartMovingChip';
import { trailLines } from './trailJoin';
import { useRecentLoop } from './useRecentLoop';
import { useStartFlow } from './useStartFlow';

const edgePt = spacing.lg;

/** Leaves the recorder for the map; recording carries on (the map's Start leads back). */
function closeRecorder() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * The full-screen recorder, opened from the map's Start: live map with the trail on top, glanceable stats and big
 * controls below. Start runs location → the one-time background, notification and motion rationales → the optional
 * countdown → recording; the save screen replaces it. Done on the summary closes it.
 */
export function RecordScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const recorder = useActivity();
  const recentLoop = useRecentLoop(recorder.closedLoop);
  const [barHeight, setBarHeight] = useState(0);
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

  // Done on the summary (finished → idle) closes the recorder; leaving with the summary open dismisses it.
  const lastPhaseRef = useRef(recorder.phase);
  useEffect(() => {
    const before = lastPhaseRef.current;
    lastPhaseRef.current = recorder.phase;
    if (before === 'finished' && recorder.phase === 'idle') closeRecorder();
  }, [recorder.phase]);
  const leave = useEffectEvent(() => {
    if (recorder.phase === 'finished') recorder.dismissSummary();
  });
  useEffect(
    () => () => {
      leave();
    },
    [],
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

  if (pending?.step === 'notifications') {
    // The answer is remembered either way; the system prompt shows at most once from here.
    const next = () => void continueStart(pending.type, 'notifications');
    return (
      <NotificationRationale
        busy={asking}
        onContinue={() => {
          setAsking(true);
          void writeNotificationsAsked()
            .then(requestPushPermission)
            .catch(() => 'blocked' as const)
            .finally(() => {
              setAsking(false);
              next();
            });
        }}
        onNotNow={() => {
          void writeNotificationsAsked().finally(next);
        }}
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

  const trail = trailLines(recorder.points);
  const recording = recorder.phase === 'active' && recorder.activity?.status === 'recording';
  const idle = recorder.phase === 'idle' || recorder.phase === 'loading';
  const banner = recorder.gpsLost ? (
    <GpsLostBanner />
  ) : recentLoop ? (
    <LoopClosedChip key={recentLoop.id} areaM2={recentLoop.areaM2} />
  ) : recorder.stationary ? (
    <StartMovingChip />
  ) : undefined;
  return (
    <View style={styles.flex}>
      {recording && options.keepAwake && <KeepScreenAwake />}
      <View style={styles.flex}>
        <QabzaMap
          showUserLocation={located}
          following={following}
          onFollowingChange={setFollowing}
          topInset={barHeight}
          bottomInset={mapPanelOverlapPt}
          trail={trail}
          plannedRoutes={planned}
        />
        <View
          style={styles.top}
          pointerEvents="box-none"
          onLayout={(event) => {
            setBarHeight(event.nativeEvent.layout.height);
          }}
        >
          <TopBar below={banner}>
            <BarButton
              icon={{ ios: 'chevron.down', android: 'keyboard_arrow_down' }}
              accessibilityLabel={t.record.toMap}
              accessibilityHint={idle ? undefined : t.record.toMapHint}
              onPress={closeRecorder}
            />
            <View style={styles.flex} />
            {idle && (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t.record.options}
                accessibilityHint={t.record.optionsHint}
                onPress={() => {
                  router.push('/record-options');
                }}
                style={styles.pill}
              >
                <Icon
                  name={{ ios: 'slider.horizontal.3', android: 'tune' }}
                  size={20}
                  tintColor={colors.text}
                />
                <AppText variant="button">{t.record.options}</AppText>
              </PressableScale>
            )}
          </TopBar>
        </View>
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
      <MapPanel>
        <ActivityControls onStart={onStart} />
      </MapPanel>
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
    top: { position: 'absolute', top: 0, start: 0, end: 0 },
    pill: {
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceRaised,
    },
    // Above the attribution row (~32pt tall) and the panel's overlap; the end edge (left in Urdu).
    recenter: { position: 'absolute', end: edgePt, bottom: mapPanelOverlapPt + spacing.xxxl },
  }),
);
