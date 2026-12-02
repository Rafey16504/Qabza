import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { useProfileStats } from '@/features/history/useProfileStats';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { TerritoryCard } from '@/features/territory/TerritoryCard';
import type { Territory } from '@/features/territory/territoryApi';
import { useTerritories } from '@/features/territory/useTerritories';
import { tourSeenKey, tourSeenSchema } from '@/features/tour/tourCards';
import { useStrings } from '@/i18n';
import { readPreference } from '@/lib/preferences';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { AreaChip } from './AreaChip';
import { MapRoutesButton } from './MapRoutesButton';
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
const topGapPt = spacing.md;
// The area chip's row; the territory notice sits under it.
const chipRowPt = touch.min + spacing.sm;
// The map compass sits 8 pt from the top end corner and is about 40 pt wide.
const compassClearPt = 56;

export function MapScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const { access, request, openSettings } = useLocationAccess();
  const insets = useSafeAreaInsets();
  const [following, setFollowing] = useState(true);
  // "Not now" shows the map without the player; the recenter button brings the rationale back.
  const [declined, setDeclined] = useState(false);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const { territories, zoomedOut, failed } = useTerritories(viewport);
  // A copy, so the card keeps showing what was tapped while shapes refetch.
  const [selected, setSelected] = useState<Territory | null>(null);
  const { stats, refresh: refreshStats } = useProfileStats();
  const unread = useUnreadCount();

  // The area held changes with every capture: refresh it whenever the map comes back into view.
  useFocusEffect(
    useCallback(() => {
      refreshStats();
    }, [refreshStats]),
  );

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
      <View style={[styles.chip, { top: insets.top + topGapPt }]}>
        <AreaChip
          areaHeldM2={stats?.areaHeldM2 ?? null}
          onPress={() => {
            router.navigate('/profile');
          }}
        />
        <NotificationBell
          unread={unread}
          onPress={() => {
            router.push('/notifications');
          }}
        />
      </View>
      {(zoomedOut || failed) && (
        <View
          pointerEvents="none"
          style={[styles.noticeLane, { top: insets.top + topGapPt + chipRowPt }]}
        >
          <View accessibilityLiveRegion="polite" style={styles.notice}>
            <AppText variant="labelStrong" style={styles.noticeText}>
              {zoomedOut ? t.map.zoomIn : t.map.loadFailed}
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
        <MapRoutesButton
          onPress={() => {
            router.push('/routes');
          }}
        />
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
    // Start/end, not left/right: the layout mirrors in Urdu (the map itself doesn't).
    controls: {
      position: 'absolute',
      end: buttonGapPt,
      width: recenterButtonSizePt,
      gap: buttonGapPt,
    },
    card: { position: 'absolute', start: buttonGapPt, end: buttonGapPt },
    // Top start corner: the area chip, then the bell; the compass is in the top end corner (QabzaMap mirrors it).
    chip: {
      position: 'absolute',
      start: buttonGapPt,
      end: compassClearPt,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    // Clear of the compass on both sides, so large text wraps instead of running under it.
    noticeLane: {
      position: 'absolute',
      start: compassClearPt,
      end: compassClearPt,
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
