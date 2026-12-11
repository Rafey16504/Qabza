import type { ActivityType } from '@qabza/shared';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { BarButton } from '@/components/ui/BarButton';
import { MapPanel, mapPanelOverlapPt } from '@/components/ui/MapPanel';
import { roundButtonSizePt } from '@/components/ui/RoundButton';
import { TopBar } from '@/components/ui/TopBar';
import { useStrings } from '@/i18n';

import { LocationRationale } from '@/features/map/LocationRationale';
import { ensureLocationServices, useLocationServices } from '@/features/map/locationServices';
import { mapConfig } from '@/features/map/mapConfig';
import { QabzaMap } from '@/features/map/QabzaMap';
import { RecenterButton, recenterButtonSizePt } from '@/features/map/RecenterButton';
import type { MapPlannedRoute, MapViewport } from '@/features/map/types';
import { useLocationAccess } from '@/features/map/useLocationAccess';
import { useFollowedRoute } from '@/features/routes/followedRoute';
import { VoiceMuteButton } from '@/features/routes/voice/VoiceMuteButton';
import { territoryConfig } from '@/features/territory/territoryConfig';
import { useTerritories } from '@/features/territory/useTerritories';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { ActivityControls } from './ActivityControls';
import { useActivity } from './activityContext';
import { GpsLostBanner } from './GpsLostBanner';
import { KeepScreenAwake } from './KeepScreenAwake';
import { PrestartNoticeLine } from './PrestartNoticeLine';
import { prestartNotice } from './recordingAccess';
import { useRecordOptions, writeLocationAsked } from './recordOptions';
import { SaveActivityScreen } from './SaveActivityScreen';
import { openScreenOffSettings } from './screenOffAccess';
import { StartRationale } from './StartRationale';
import { StartCountdown } from './StartCountdown';
import { LoopClosedChip } from './LoopClosedChip';
import { StartMovingChip } from './StartMovingChip';
import { trailLines, trailTip } from './trailJoin';
import { useBackgroundAccess } from './useBackgroundAccess';
import { useStartFlow } from './useStartFlow';

const edgePt = spacing.lg;
// Above the attribution row (~32pt tall) and the panel's overlap.
const mapButtonsBottomPt = mapPanelOverlapPt + spacing.xxxl;

/** Leaves the recorder for the map; recording carries on (the map's Start leads back). */
function closeRecorder() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * The full-screen recorder, opened from the map's Start: live map with territory under the trail (step 46: choose
 * new land or someone else's), glanceable stats and big controls below. Start runs location → the one-time
 * background, notification and motion rationales (each asked once; a quiet line over Start after that) → the optional
 * countdown → recording; the save screen replaces it. Done on the summary closes it.
 */
export function RecordScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const recorder = useActivity();
  const [barHeight, setBarHeight] = useState(0);
  const [mapHeight, setMapHeight] = useState(0);
  const { access, request, openSettings } = useLocationAccess();
  const [following, setFollowing] = useState(true);
  const [showLocationRationale, setShowLocationRationale] = useState(false);
  const options = useRecordOptions();
  const followed = useFollowedRoute();
  // The followed route sits under the live trail; voice directions (routes/voice) speak its turns.
  const planned = useMemo<MapPlannedRoute[] | undefined>(
    () => (followed ? [{ key: followed.id, lines: followed.lines, selected: true }] : undefined),
    [followed],
  );
  const located = access === 'granted';
  const screenOff = useBackgroundAccess();
  const servicesOn = useLocationServices(located);
  const notice = prestartNotice({ location: access, servicesOn, ...screenOff });
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  // Dot and camera follow the recording's own fixes, so they sit exactly on the trail's end.
  const position = useMemo(
    () => trailTip(recorder.points, recorder.activity),
    [recorder.points, recorder.activity],
  );
  // A wider fetch than the map's view: a camera following the player refetches every few hundred metres, not 100.
  const { territories } = useTerritories(viewport, territoryConfig.recordPrefetchShare);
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

  // Asked before: the line over Start says why, and Start (or recentre) takes its action instead of the full screen.
  const fixLocation = () => void (access === 'blocked' ? openSettings() : request());
  const askLocation = () => {
    if (screenOff.locationAsked) fixLocation();
    else setShowLocationRationale(true);
  };
  const fixAccess = () => {
    if (notice === 'servicesOff') void ensureLocationServices();
    else if (notice === 'backgroundOff') {
      void openScreenOffSettings(screenOff.background).finally(screenOff.refresh);
    } else fixLocation();
  };
  const onStart = (type: ActivityType) => {
    if (!located) {
      askLocation();
      return;
    }
    // The phone's Location switch comes before any other question: nothing records without it.
    void ensureLocationServices().then((on) => {
      if (on) void continueStart(type, 'location');
    });
  };
  const answerLocation = (then: () => void) => {
    void writeLocationAsked().finally(() => {
      screenOff.refresh();
      then();
    });
  };

  if (recorder.phase === 'reviewing') return <SaveActivityScreen />;

  if (pending && pending.step !== 'countdown') {
    return (
      <StartRationale
        step={pending.step}
        type={pending.type}
        busy={asking}
        setBusy={setAsking}
        onDone={(type, after) => {
          screenOff.refresh();
          void continueStart(type, after);
        }}
      />
    );
  }

  if (showLocationRationale && !located) {
    return (
      <LocationRationale
        blocked={access === 'blocked'}
        onAllow={() => {
          // Either answer to the system prompt closes this; after a no, the line over Start says what's missing.
          answerLocation(() => {
            void request().finally(() => {
              setShowLocationRationale(false);
            });
          });
        }}
        onOpenSettings={() => {
          answerLocation(() => void openSettings());
        }}
        onNotNow={() => {
          answerLocation(() => {
            setShowLocationRationale(false);
          });
        }}
      />
    );
  }

  const trail = trailLines(recorder.points);
  const recording = recorder.phase === 'active' && recorder.activity?.status === 'recording';
  const idle = recorder.phase === 'idle' || recorder.phase === 'loading';
  const muteShown = followed !== null && !idle;
  const buttonsHeight = recenterButtonSizePt + (muteShown ? spacing.md + roundButtonSizePt : 0);
  // Large text makes the panel so tall that the map buttons would reach up to the compass: they line up beside it.
  const besideCompass =
    mapHeight > 0 &&
    mapHeight - mapButtonsBottomPt - buttonsHeight < barHeight + mapConfig.compassClearPt;
  const banner =
    recorder.gpsLost || recorder.servicesOff ? (
      <GpsLostBanner servicesOff={recorder.servicesOff} />
    ) : recorder.closedLoop ? (
      <LoopClosedChip key={recorder.closedLoop.id} areaM2={recorder.closedLoop.areaM2} />
    ) : recorder.stationary ? (
      <StartMovingChip />
    ) : undefined;
  return (
    <View style={styles.flex}>
      {recording && options.keepAwake && <KeepScreenAwake />}
      <View
        style={styles.flex}
        onLayout={(event) => {
          setMapHeight(event.nativeEvent.layout.height);
        }}
      >
        <QabzaMap
          showUserLocation={located}
          position={position}
          following={following}
          onFollowingChange={setFollowing}
          topInset={barHeight}
          bottomInset={mapPanelOverlapPt}
          trail={trail}
          plannedRoutes={planned}
          territories={territories}
          onViewportChange={setViewport}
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
        <View
          style={[
            styles.mapButtons,
            besideCompass
              ? [styles.besideCompass, { top: barHeight + spacing.sm }]
              : styles.aboveAttribution,
          ]}
        >
          {muteShown && <VoiceMuteButton />}
          <RecenterButton
            active={located && following}
            onPress={() => {
              if (!located) {
                askLocation();
                return;
              }
              void ensureLocationServices().then((on) => {
                if (on) setFollowing(true);
              });
            }}
          />
        </View>
      </View>
      <MapPanel>
        <ActivityControls
          onStart={onStart}
          prestartNotice={notice && <PrestartNoticeLine notice={notice} onAction={fixAccess} />}
        />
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
    mapButtons: { position: 'absolute', gap: spacing.md },
    aboveAttribution: { end: edgePt, bottom: mapButtonsBottomPt },
    besideCompass: { end: edgePt + mapConfig.compassClearPt, flexDirection: 'row' },
  }),
);
