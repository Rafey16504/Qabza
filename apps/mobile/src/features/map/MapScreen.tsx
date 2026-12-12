import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { TopBar } from '@/components/ui/TopBar';
import { useActivity } from '@/features/activity/activityContext';
import { useProfileStats } from '@/features/history/useProfileStats';
import { NativeTabInsetProbe } from '@/features/navigation/NativeTabInsetProbe';
import { useTabBarInset } from '@/features/navigation/useTabBarInset';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { MeButton } from '@/features/progress/MeButton';
import { TerritoryCard } from '@/features/territory/TerritoryCard';
import type { Territory } from '@/features/territory/territoryApi';
import { useOwnCaptures } from '@/features/territory/useOwnCaptures';
import { useTerritories } from '@/features/territory/useTerritories';
import { tourSeenKey, tourSeenSchema } from '@/features/tour/tourCards';
import { useStrings } from '@/i18n';
import { useReach } from '@/lib/network';
import { readPreference } from '@/lib/preferences';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { AreaChip } from './AreaChip';
import { CaptureDock } from './CaptureDock';
import { LocationRationale } from './LocationRationale';
import { ensureLocationServices } from './locationServices';
import { mapConfig } from './mapConfig';
import { QabzaMap } from './QabzaMap';
import { RecenterButton, recenterButtonSizePt } from './RecenterButton';
import type { MapViewport } from './types';
import { useLocationAccess } from './useLocationAccess';

const edgePt = spacing.lg;
// The dock's height before it has been measured (a pill plus its shadow).
const dockGuessPt = touch.regular + spacing.xs;
// Recording, paused, unfinished or waiting to be saved: Start leads back to it.
const recordingPhases: ReadonlySet<string> = new Set(['active', 'interrupted', 'reviewing']);

/**
 * Capture tab: the territory map under a top bar (picture, area held, notifications), with Routes and Start docked
 * above the tab bar. Start opens the full-screen recorder; an activity still running at launch opens it by itself.
 */
export function MapScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const { access, request, openSettings } = useLocationAccess();
  const tabBarInset = useTabBarInset();
  // iOS: the system bar's height is measured (the window's bottom inset is only a first guess before that).
  const { bottom: windowBottom } = useSafeAreaInsets();
  const [nativeTabInset, setNativeTabInset] = useState<number | null>(null);
  const [barHeight, setBarHeight] = useState(0);
  const [dockHeight, setDockHeight] = useState(dockGuessPt);
  const recorder = useActivity();
  const recording = recordingPhases.has(recorder.phase);
  const [following, setFollowing] = useState(true);
  // "Not now" (or refusing the system prompt) shows the map without the player; the recenter button brings the
  // rationale back.
  const [declined, setDeclined] = useState(false);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const { territories, zoomedOut, failed: territoryFailed } = useTerritories(viewport);
  // Offline or server down, the bar's banner already says so (and the player's own land is the phone's copy).
  const reach = useReach();
  const failed = territoryFailed && reach === 'online';
  // A copy, so the card keeps showing what was tapped while shapes refetch.
  const [selected, setSelected] = useState<Territory | null>(null);
  const { stats, refresh: refreshStats } = useProfileStats();
  const unread = useUnreadCount();

  // The area held changes with every capture: refresh it when the map comes back into view and when a capture finishes
  // (returning from the recorder comes before the worker's result).
  useFocusEffect(
    useCallback(() => {
      refreshStats();
    }, [refreshStats]),
  );
  useOwnCaptures(refreshStats);

  // Once per launch: an activity the recorder found running (or left unfinished) opens the recorder.
  const launchCheckedRef = useRef(false);
  useEffect(() => {
    if (launchCheckedRef.current || recorder.phase === 'loading') return;
    launchCheckedRef.current = true;
    if (recordingPhases.has(recorder.phase)) router.push('/record');
  }, [recorder.phase]);

  // First map visit on this phone: the game tour, once (Account → How Qabza works brings it back).
  useEffect(() => {
    void readPreference(tourSeenKey, tourSeenSchema, false).then((seen) => {
      if (!seen) router.push('/tour');
    });
  }, []);

  if (access === 'checking') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} accessibilityLabel={t.map.loading} />
      </View>
    );
  }

  if (access !== 'granted' && !declined) {
    return (
      <LocationRationale
        blocked={access === 'blocked'}
        onAllow={() => {
          // A no to the system prompt is an answer too: the map opens, as after "Not now".
          void request().then((granted) => {
            if (!granted) setDeclined(true);
          });
        }}
        onOpenSettings={() => void openSettings()}
        onNotNow={() => {
          setDeclined(true);
        }}
      />
    );
  }

  const located = access === 'granted';
  const barInset = process.env.EXPO_OS === 'ios' ? (nativeTabInset ?? windowBottom) : tabBarInset;
  const dockBottom = barInset + spacing.md;
  return (
    <View style={styles.flex}>
      {process.env.EXPO_OS === 'ios' && <NativeTabInsetProbe onInset={setNativeTabInset} />}
      <QabzaMap
        showUserLocation={located}
        following={following}
        onFollowingChange={setFollowing}
        topInset={barHeight}
        bottomInset={dockBottom + dockHeight}
        territories={territories}
        onTerritoryPress={(key) => {
          setSelected(territories.find((t) => t.key === key) ?? null);
        }}
        onViewportChange={setViewport}
      />
      <View
        style={styles.top}
        pointerEvents="box-none"
        onLayout={(event) => {
          setBarHeight(event.nativeEvent.layout.height);
        }}
      >
        <TopBar>
          <MeButton />
          <View style={styles.chip}>
            <AreaChip
              areaHeldM2={stats?.areaHeldM2 ?? null}
              onPress={() => {
                router.navigate('/profile');
              }}
            />
          </View>
          <NotificationBell
            unread={unread}
            onPress={() => {
              router.push('/notifications');
            }}
          />
        </TopBar>
      </View>
      {(zoomedOut || failed) && (
        <View pointerEvents="none" style={[styles.noticeLane, { top: barHeight + spacing.md }]}>
          <View accessibilityLiveRegion="polite" style={styles.notice}>
            <AppText variant="labelStrong" style={styles.noticeText}>
              {zoomedOut ? t.map.zoomIn : t.map.loadFailed}
            </AppText>
          </View>
        </View>
      )}
      <View style={[styles.bottom, { bottom: dockBottom }]} pointerEvents="box-none">
        <View style={styles.recenter}>
          <RecenterButton
            active={located && following}
            onPress={() => {
              if (!located) {
                setDeclined(false);
                return;
              }
              void ensureLocationServices().then((on) => {
                if (on) setFollowing(true);
              });
            }}
          />
        </View>
        {selected && (
          <TerritoryCard
            territory={selected}
            onClose={() => {
              setSelected(null);
            }}
          />
        )}
        <View
          onLayout={(event) => {
            setDockHeight(event.nativeEvent.layout.height);
          }}
        >
          <CaptureDock
            recording={recording}
            onRoutes={() => {
              router.push('/routes');
            }}
            onStart={() => {
              router.push('/record');
            }}
          />
        </View>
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
    top: { position: 'absolute', top: 0, start: 0, end: 0 },
    // The area chip takes the middle of the bar and gives way first when text is large.
    chip: { flex: 1, alignItems: 'flex-start' },
    // Start/end, not left/right: the layout mirrors in Urdu (the map itself doesn't).
    bottom: { position: 'absolute', start: edgePt, end: edgePt, gap: spacing.md },
    recenter: { alignSelf: 'flex-end', width: recenterButtonSizePt },
    // Clear of the compass on both sides, so large text wraps instead of running under it.
    noticeLane: {
      position: 'absolute',
      start: mapConfig.compassClearPt,
      end: mapConfig.compassClearPt,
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
