import Mapbox, {
  Camera,
  type CameraStop,
  CircleLayer,
  FillLayer,
  Images,
  LineLayer,
  LocationPuck,
  MapView,
  ShapeSource,
  Viewport,
} from '@rnmapbox/maps';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useStrings } from '@/i18n';
import { env } from '@/lib/env';
import { makeStyles, useTheme, type ColorScheme } from '@/theme';

import { circleRing } from './circle';
import { mapConfig } from './mapConfig';
import { firstLabelLayerId, qabzaDayStyle, qabzaNightStyle } from './qabzaMapStyle';
import { skinTiles } from './skinImages';
import { patternInk, skinIds, skinImageId, type PatternSkinId } from './skins';
import { territoryStyleFor } from './territoryStyle';
import type {
  Basemap,
  LatLng,
  MapBounds,
  MapPlannedRoute,
  MapTerritory,
  MapViewport,
  MapZone,
} from './types';

// The only file that imports the map SDK. Props and callbacks use plain types (types.ts), so a switch to
// MapLibre stays inside this file.
void Mapbox.setAccessToken(env.EXPO_PUBLIC_MAPBOX_TOKEN);

const basemapJson: Record<Basemap, string> = {
  night: JSON.stringify(qabzaNightStyle),
  day: JSON.stringify(qabzaDayStyle),
};
const schemeBasemap: Record<ColorScheme, Basemap> = { dark: 'night', light: 'day' };

const toPosition = ({ longitude, latitude }: LatLng): [number, number] => [longitude, latitude];

const isMine = ['==', ['get', 'mine'], true] as const;
const hasPattern = ['!=', ['get', 'skin'], 'plain'] as const;
const patternSkins = skinIds.filter((id): id is PatternSkinId => id !== 'plain');

/** Every pattern tile for one basemap's ink, registered once with the map. */
function patternImages(basemap: Basemap) {
  return Object.fromEntries(
    patternSkins.map((skin) => [skinImageId(skin, basemap), skinTiles[skin][patternInk[basemap]]]),
  );
}
const isDraft = ['==', ['get', 'draft'], true] as const;
const isSelected = ['==', ['get', 'selected'], true] as const;

// Map layer styles in the current scheme's colours, built once per scheme.
const useLayerStyles = makeStyles(({ colors, mapColors }) => {
  const territory = territoryStyleFor(colors);
  return {
    // Light core on a dark casing (night) or dark on light (day): stands out on the basemap and over both
    // territory colours.
    trailCasing: {
      lineColor: mapColors.trailCasing,
      lineWidth: 9,
      lineCap: 'round',
      lineJoin: 'round',
    },
    trailLine: { lineColor: mapColors.trail, lineWidth: 5, lineCap: 'round', lineJoin: 'round' },
    // Territory: translucent fill (colour by owner group), outlines that differ in pattern too (solid thick =
    // mine, dashed = others), so the two never rely on colour alone.
    territoryFill: {
      fillColor: ['case', isMine, territory.mine.color, territory.others.color],
      fillOpacity: ['case', isMine, territory.mine.fillOpacity, territory.others.fillOpacity],
    },
    mineOutline: {
      lineColor: territory.mine.color,
      lineWidth: territory.mine.lineWidth,
      lineJoin: 'round',
    },
    othersOutline: {
      lineColor: territory.others.color,
      lineWidth: territory.others.lineWidth,
      lineDasharray: [2, 1.5] as number[],
    },
    // Privacy zones: translucent neutral fill with a dashed outline; the zone being placed gets a thicker one.
    zoneFill: { fillColor: mapColors.zone, fillOpacity: 0.1 },
    zoneOutline: {
      lineColor: mapColors.zone,
      lineWidth: ['case', isDraft, 3, 2],
      lineDasharray: [2, 1] as number[],
    },
    // Planned routes: dashed marigold on the trail casing, under the live trail; the selected one is thicker.
    planCasing: {
      lineColor: mapColors.trailCasing,
      lineWidth: ['case', isSelected, 9, 6],
      lineCap: 'round',
      lineJoin: 'round',
    },
    planLine: {
      lineColor: mapColors.plan,
      lineWidth: ['case', isSelected, 5, 3],
      lineDasharray: [1.5, 1] as number[],
      lineJoin: 'round',
    },
    waypoint: {
      circleRadius: 6,
      circleColor: mapColors.plan,
      circleStrokeColor: mapColors.trailCasing,
      circleStrokeWidth: 2,
    },
    puck: mapColors.trail,
  } as const;
});

function territoryCollection(territories: MapTerritory[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: territories.map((t) => ({
      type: 'Feature',
      id: t.key,
      properties: { key: t.key, mine: t.isMine, skin: t.skin },
      geometry: { type: 'MultiPolygon', coordinates: t.coordinates },
    })),
  };
}

function zoneCollection(zones: MapZone[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: zones.map((z) => ({
      type: 'Feature',
      id: z.key,
      properties: { draft: z.draft === true },
      geometry: { type: 'Polygon', coordinates: [circleRing(z.center, z.radiusM)] },
    })),
  };
}

function plannedCollection(routes: MapPlannedRoute[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: routes
      .map((r) => ({ ...r, lines: r.lines.filter((line) => line.length >= 2) }))
      .filter((r) => r.lines.length > 0)
      .map((r) => ({
        type: 'Feature',
        id: r.key,
        properties: { selected: r.selected === true },
        geometry: {
          type: 'MultiLineString',
          coordinates: r.lines.map((line) => line.map(toPosition)),
        },
      })),
  };
}

function waypointShape(points: LatLng[]): GeoJSON.MultiPoint {
  return { type: 'MultiPoint', coordinates: points.map(toPosition) };
}

function trailLines(trail: LatLng[] | LatLng[][] | undefined): GeoJSON.MultiLineString | null {
  if (!trail || trail.length === 0) return null;
  const lines = (isSegmented(trail) ? trail : [trail]).filter((line) => line.length >= 2);
  return lines.length === 0
    ? null
    : { type: 'MultiLineString', coordinates: lines.map((line) => line.map(toPosition)) };
}

function isSegmented(trail: LatLng[] | LatLng[][]): trail is LatLng[][] {
  return Array.isArray(trail[0]);
}

interface QabzaMapProps {
  basemap?: Basemap;
  /** Draw the player's position. Needs foreground location permission. */
  showUserLocation: boolean;
  /** Keep the camera on the player. A pan or zoom by hand turns this off through onFollowingChange. */
  following: boolean;
  onFollowingChange?: (following: boolean) => void;
  /** Space (pt) the system bars cover, so the compass, logo and attribution stay visible. */
  topInset?: number;
  bottomInset?: number;
  /**
   * A route to draw, oldest point first: one line (the activity being recorded) or separate segments (a finished
   * activity, so pauses aren't bridged). Lines with fewer than 2 points are skipped.
   */
  trail?: LatLng[] | LatLng[][];
  /** Open the map framed on this box instead of the default centre (e.g. a finished route). */
  fitBounds?: MapBounds;
  /** Move the camera to frame this box each time a new one is given (e.g. a freshly built loop). */
  frameBounds?: MapBounds;
  /** Territory shapes, drawn under the trail. */
  territories?: MapTerritory[];
  /** Privacy zones, drawn over territory and under the trail. */
  zones?: MapZone[];
  /** Planned routes (drawn, saved or followed), dashed, over territory and zones and under the trail. */
  plannedRoutes?: MapPlannedRoute[];
  /** Points of the route being drawn, as dots on top. */
  waypoints?: LatLng[];
  /** The map was tapped somewhere (not on a territory with onTerritoryPress). */
  onPress?: (point: LatLng) => void;
  /** A territory was tapped (its key). */
  onTerritoryPress?: (key: string) => void;
  /** The camera stopped moving for a moment (mapConfig.viewportSettleMs): what the map now shows. */
  onViewportChange?: (viewport: MapViewport) => void;
}

export function QabzaMap({
  basemap,
  showUserLocation,
  following,
  onFollowingChange,
  topInset = 0,
  bottomInset = 0,
  trail,
  fitBounds,
  frameBounds,
  territories,
  zones,
  plannedRoutes,
  waypoints,
  onPress,
  onTerritoryPress,
  onViewportChange,
}: QabzaMapProps) {
  const { scheme } = useTheme();
  const t = useStrings();
  const layers = useLayerStyles();
  const viewportRef = useRef<ComponentRef<typeof Viewport>>(null);
  // Viewport commands sent before the native map has loaded are dropped, so wait for it.
  const [mapLoaded, setMapLoaded] = useState(false);
  const follow = mapLoaded && showUserLocation && following;

  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    },
    [],
  );
  const territoryShape = useMemo(() => territoryCollection(territories ?? []), [territories]);
  const trailShape = useMemo(() => trailLines(trail), [trail]);
  const zoneShape = useMemo(() => (zones ? zoneCollection(zones) : null), [zones]);
  const plannedShape = useMemo(
    () => (plannedRoutes ? plannedCollection(plannedRoutes) : null),
    [plannedRoutes],
  );
  const waypointsShape = useMemo(
    () => (waypoints && waypoints.length > 0 ? waypointShape(waypoints) : null),
    [waypoints],
  );

  useEffect(() => {
    if (!follow) return;
    viewportRef.current
      ?.transitionTo(
        { kind: 'followPuck', options: { zoom: mapConfig.followZoom, bearing: 'keep', pitch: 0 } },
        { kind: 'default', maxDurationMs: mapConfig.recenterAnimationMs },
      )
      .catch((error: unknown) => {
        console.warn('Map follow failed', error);
      });
  }, [follow]);

  const activeBasemap = basemap ?? schemeBasemap[scheme];
  const styleJson = basemapJson[activeBasemap];
  const skinImages = useMemo(() => patternImages(activeBasemap), [activeBasemap]);
  const skinStyle = useMemo(
    () => ({
      fillPattern: [
        'concat',
        'qabza-skin-',
        ['get', 'skin'],
        `-${patternInk[activeBasemap]}`,
      ] as const,
    }),
    [activeBasemap],
  );
  const cameraRef = useRef<ComponentRef<typeof Camera>>(null);
  // A basemap swap (the system switching light/dark) moves the camera back to the player even when they had
  // panned away, so keep the last camera and put it back once the new style has loaded.
  const lastCameraRef = useRef<CameraStop | null>(null);
  const swappingStyleRef = useRef(false);
  const shownStyleRef = useRef(styleJson);
  // Layout effect: flagged before the native style-loaded event can reach JS.
  useLayoutEffect(() => {
    if (shownStyleRef.current === styleJson) return;
    shownStyleRef.current = styleJson;
    swappingStyleRef.current = true;
  }, [styleJson]);

  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!mapLoaded || !frameBounds) return;
    cameraRef.current?.fitBounds(
      [frameBounds.east, frameBounds.north],
      [frameBounds.west, frameBounds.south],
      [
        mapConfig.fitPaddingPt + topInset,
        mapConfig.fitPaddingPt,
        mapConfig.fitPaddingPt + bottomInset,
        mapConfig.fitPaddingPt,
      ],
      reducedMotion ? 0 : mapConfig.frameAnimationMs,
    );
    // Insets and the motion setting rarely change; reframing on them is harmless.
  }, [frameBounds, mapLoaded, topInset, bottomInset, reducedMotion]);

  const ornament = { bottom: 8 + bottomInset };
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      styleJSON={styleJson}
      compassEnabled
      // The compass sits in the top end corner, opposite the area chip. The native map already
      // mirrors ornament positions in RTL (seen on Android in step 26b-1), so `right` means "end" here.
      compassPosition={{ top: 8 + topInset, right: 8 }}
      scaleBarEnabled={false}
      logoEnabled
      logoPosition={{ ...ornament, left: 8 }}
      attributionEnabled
      attributionPosition={{ ...ornament, left: 96 }}
      accessibilityLabel={t.map.label}
      onPress={(feature) => {
        if (!onPress) return;
        const [longitude, latitude] = feature.geometry.coordinates;
        if (longitude !== undefined && latitude !== undefined) onPress({ latitude, longitude });
      }}
      onDidFinishLoadingMap={() => {
        setMapLoaded(true);
      }}
      onDidFinishLoadingStyle={() => {
        if (!swappingStyleRef.current) return;
        swappingStyleRef.current = false;
        const last = lastCameraRef.current;
        if (!follow && last) cameraRef.current?.setCamera({ ...last, animationDuration: 0 });
      }}
      // Not onMapIdle: the pulsing location puck keeps the map rendering, so it never goes idle.
      onCameraChanged={({ properties: { bounds, center, zoom, heading, pitch } }) => {
        if (!swappingStyleRef.current) {
          lastCameraRef.current = { centerCoordinate: center, zoomLevel: zoom, heading, pitch };
        }
        if (!onViewportChange) return;
        if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          settleTimerRef.current = null;
          const [east = 0, north = 0] = bounds.ne;
          const [west = 0, south = 0] = bounds.sw;
          onViewportChange({ west, south, east, north, zoom });
        }, mapConfig.viewportSettleMs);
      }}
    >
      <Camera
        ref={cameraRef}
        defaultSettings={
          fitBounds
            ? {
                bounds: {
                  ne: [fitBounds.east, fitBounds.north],
                  sw: [fitBounds.west, fitBounds.south],
                },
                padding: {
                  paddingTop: mapConfig.fitPaddingPt + topInset,
                  paddingBottom: mapConfig.fitPaddingPt + bottomInset,
                  paddingLeft: mapConfig.fitPaddingPt,
                  paddingRight: mapConfig.fitPaddingPt,
                },
              }
            : {
                centerCoordinate: toPosition(mapConfig.fallbackCenter),
                zoomLevel: mapConfig.fallbackZoom,
              }
        }
      />
      <Viewport
        ref={viewportRef}
        onStatusChanged={(event) => {
          if (event.to.kind === 'idle' && event.reason === 'UserInteraction') {
            onFollowingChange?.(false);
          }
        }}
      />
      <Images images={skinImages} />
      <ShapeSource
        id="qabza-territory"
        shape={territoryShape}
        // A source with onPress swallows taps on its shapes (MapView.onPress never fires), so it listens only on
        // screens that use territory taps; planning screens need every map tap to reach onPress.
        onPress={
          onTerritoryPress
            ? (event) => {
                const key: unknown = event.features[0]?.properties?.key;
                if (typeof key === 'string') onTerritoryPress(key);
              }
            : undefined
        }
      >
        {/* Under the labels, so street names stay readable through territory. */}
        <FillLayer
          id="qabza-territory-fill"
          belowLayerID={firstLabelLayerId}
          style={layers.territoryFill}
        />
        {/* The owner's skin over the fill and under the outlines, so mine vs others keeps its outline. */}
        <FillLayer
          id="qabza-territory-skin"
          belowLayerID={firstLabelLayerId}
          filter={hasPattern}
          style={skinStyle}
        />
        <LineLayer
          id="qabza-territory-others"
          belowLayerID={firstLabelLayerId}
          filter={['!', isMine]}
          style={layers.othersOutline}
        />
        <LineLayer
          id="qabza-territory-mine"
          belowLayerID={firstLabelLayerId}
          filter={isMine}
          style={layers.mineOutline}
        />
      </ShapeSource>
      {zoneShape && (
        <ShapeSource id="qabza-zones" shape={zoneShape}>
          <FillLayer id="qabza-zones-fill" style={layers.zoneFill} />
          <LineLayer id="qabza-zones-outline" style={layers.zoneOutline} />
        </ShapeSource>
      )}
      {plannedShape && (
        <ShapeSource id="qabza-planned" shape={plannedShape}>
          <LineLayer id="qabza-planned-casing" style={layers.planCasing} />
          <LineLayer id="qabza-planned-line" style={layers.planLine} />
        </ShapeSource>
      )}
      {trailShape && (
        <ShapeSource id="qabza-trail" shape={trailShape}>
          <LineLayer id="qabza-trail-casing" style={layers.trailCasing} />
          <LineLayer id="qabza-trail-line" style={layers.trailLine} />
        </ShapeSource>
      )}
      {waypointsShape && (
        <ShapeSource id="qabza-waypoints" shape={waypointsShape}>
          <CircleLayer id="qabza-waypoints-dot" style={layers.waypoint} />
        </ShapeSource>
      )}
      {showUserLocation && (
        <LocationPuck pulsing={{ isEnabled: true, color: layers.puck, radius: 'accuracy' }} />
      )}
    </MapView>
  );
}
