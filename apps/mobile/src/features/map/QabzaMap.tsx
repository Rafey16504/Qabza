import Mapbox, {
  Camera,
  FillLayer,
  LineLayer,
  LocationPuck,
  MapView,
  ShapeSource,
  Viewport,
} from '@rnmapbox/maps';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet } from 'react-native';

import { env } from '@/lib/env';
import { mapColors } from '@/theme';

import { circleRing } from './circle';
import { mapConfig } from './mapConfig';
import { firstLabelLayerId, qabzaNightStyle } from './qabzaNightStyle';
import { territoryStyle } from './territoryStyle';
import type { Basemap, LatLng, MapBounds, MapTerritory, MapViewport, MapZone } from './types';

// The only file that imports the map SDK. Props and callbacks use plain types (types.ts), so a switch to
// MapLibre stays inside this file.
void Mapbox.setAccessToken(env.EXPO_PUBLIC_MAPBOX_TOKEN);

const basemapJson: Record<Basemap, string> = {
  night: JSON.stringify(qabzaNightStyle),
};

const toPosition = ({ longitude, latitude }: LatLng): [number, number] => [longitude, latitude];

// Chalk core on an ink casing: stands out on the night map and over both territory colours.
const trailCasingStyle = {
  lineColor: mapColors.trailCasing,
  lineWidth: 9,
  lineCap: 'round',
  lineJoin: 'round',
} as const;
const trailLineStyle = {
  lineColor: mapColors.trail,
  lineWidth: 5,
  lineCap: 'round',
  lineJoin: 'round',
} as const;

// Territory: translucent fill (colour by owner group), outlines that differ in pattern too (solid thick = mine,
// dashed = others), so the two never rely on colour alone.
const isMine = ['==', ['get', 'mine'], true] as const;
const territoryFillStyle = {
  fillColor: ['case', isMine, territoryStyle.mine.color, territoryStyle.others.color],
  fillOpacity: ['case', isMine, territoryStyle.mine.fillOpacity, territoryStyle.others.fillOpacity],
} as const;
const mineOutlineStyle = {
  lineColor: territoryStyle.mine.color,
  lineWidth: territoryStyle.mine.lineWidth,
  lineJoin: 'round',
} as const;
const othersOutlineStyle = {
  lineColor: territoryStyle.others.color,
  lineWidth: territoryStyle.others.lineWidth,
  lineDasharray: [2, 1.5] as number[],
};

function territoryCollection(territories: MapTerritory[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: territories.map((t) => ({
      type: 'Feature',
      id: t.key,
      properties: { key: t.key, mine: t.isMine },
      geometry: { type: 'MultiPolygon', coordinates: t.coordinates },
    })),
  };
}

// Privacy zones: translucent neutral fill with a dashed outline; the zone being placed gets a thicker one.
const isDraft = ['==', ['get', 'draft'], true] as const;
const zoneFillStyle = { fillColor: mapColors.zone, fillOpacity: 0.1 } as const;
const zoneOutlineStyle = {
  lineColor: mapColors.zone,
  lineWidth: ['case', isDraft, 3, 2],
  lineDasharray: [2, 1] as number[],
} as const;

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
  /** Territory shapes, drawn under the trail. */
  territories?: MapTerritory[];
  /** Privacy zones, drawn over territory and under the trail. */
  zones?: MapZone[];
  /** A territory was tapped (its key). */
  onTerritoryPress?: (key: string) => void;
  /** The camera stopped moving for a moment (mapConfig.viewportSettleMs): what the map now shows. */
  onViewportChange?: (viewport: MapViewport) => void;
}

export function QabzaMap({
  basemap = 'night',
  showUserLocation,
  following,
  onFollowingChange,
  topInset = 0,
  bottomInset = 0,
  trail,
  fitBounds,
  territories,
  zones,
  onTerritoryPress,
  onViewportChange,
}: QabzaMapProps) {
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

  const ornament = { bottom: 8 + bottomInset };
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      styleJSON={basemapJson[basemap]}
      compassEnabled
      compassPosition={{ top: 8 + topInset, right: 8 }}
      scaleBarEnabled={false}
      logoEnabled
      logoPosition={{ ...ornament, left: 8 }}
      attributionEnabled
      attributionPosition={{ ...ornament, left: 96 }}
      accessibilityLabel="Map"
      onDidFinishLoadingMap={() => {
        setMapLoaded(true);
      }}
      // Not onMapIdle: the pulsing location puck keeps the map rendering, so it never goes idle.
      onCameraChanged={({ properties: { bounds, zoom } }) => {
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
      <ShapeSource
        id="qabza-territory"
        shape={territoryShape}
        onPress={(event) => {
          const key: unknown = event.features[0]?.properties?.key;
          if (typeof key === 'string') onTerritoryPress?.(key);
        }}
      >
        {/* Under the labels, so street names stay readable through territory. */}
        <FillLayer
          id="qabza-territory-fill"
          belowLayerID={firstLabelLayerId}
          style={territoryFillStyle}
        />
        <LineLayer
          id="qabza-territory-others"
          belowLayerID={firstLabelLayerId}
          filter={['!', isMine]}
          style={othersOutlineStyle}
        />
        <LineLayer
          id="qabza-territory-mine"
          belowLayerID={firstLabelLayerId}
          filter={isMine}
          style={mineOutlineStyle}
        />
      </ShapeSource>
      {zoneShape && (
        <ShapeSource id="qabza-zones" shape={zoneShape}>
          <FillLayer id="qabza-zones-fill" style={zoneFillStyle} />
          <LineLayer id="qabza-zones-outline" style={zoneOutlineStyle} />
        </ShapeSource>
      )}
      {trailShape && (
        <ShapeSource id="qabza-trail" shape={trailShape}>
          <LineLayer id="qabza-trail-casing" style={trailCasingStyle} />
          <LineLayer id="qabza-trail-line" style={trailLineStyle} />
        </ShapeSource>
      )}
      {showUserLocation && (
        <LocationPuck pulsing={{ isEnabled: true, color: mapColors.trail, radius: 'accuracy' }} />
      )}
    </MapView>
  );
}
