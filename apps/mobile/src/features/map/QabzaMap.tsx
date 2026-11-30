import Mapbox, {
  Camera,
  LineLayer,
  LocationPuck,
  MapView,
  ShapeSource,
  Viewport,
} from '@rnmapbox/maps';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet } from 'react-native';

import { env } from '@/lib/env';

import { mapConfig } from './mapConfig';
import type { Basemap, LatLng } from './types';

// The only file that imports the map SDK. Props and callbacks use plain types (types.ts), so a switch to
// MapLibre stays inside this file.
void Mapbox.setAccessToken(env.EXPO_PUBLIC_MAPBOX_TOKEN);

const basemapUrls: Record<Basemap, string> = {
  outdoors: 'mapbox://styles/mapbox/outdoors-v12',
};

const toPosition = ({ longitude, latitude }: LatLng): [number, number] => [longitude, latitude];

// Blue core on a white casing so the trail stands out on parks, roads and water alike.
const trailCasingStyle = {
  lineColor: '#FFFFFF',
  lineWidth: 9,
  lineCap: 'round',
  lineJoin: 'round',
} as const;
const trailLineStyle = {
  lineColor: '#0A5FC2',
  lineWidth: 5,
  lineCap: 'round',
  lineJoin: 'round',
} as const;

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
  /** A route to draw as a line (e.g. the activity being recorded), oldest point first. Needs 2+ points to show. */
  trail?: LatLng[];
}

export function QabzaMap({
  basemap = 'outdoors',
  showUserLocation,
  following,
  onFollowingChange,
  topInset = 0,
  bottomInset = 0,
  trail,
}: QabzaMapProps) {
  const viewportRef = useRef<ComponentRef<typeof Viewport>>(null);
  // Viewport commands sent before the native map has loaded are dropped, so wait for it.
  const [mapLoaded, setMapLoaded] = useState(false);
  const follow = mapLoaded && showUserLocation && following;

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
      styleURL={basemapUrls[basemap]}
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
    >
      <Camera
        defaultSettings={{
          centerCoordinate: toPosition(mapConfig.fallbackCenter),
          zoomLevel: mapConfig.fallbackZoom,
        }}
      />
      <Viewport
        ref={viewportRef}
        onStatusChanged={(event) => {
          if (event.to.kind === 'idle' && event.reason === 'UserInteraction') {
            onFollowingChange?.(false);
          }
        }}
      />
      {trail && trail.length >= 2 && (
        <ShapeSource
          id="qabza-trail"
          shape={{ type: 'LineString', coordinates: trail.map(toPosition) }}
        >
          <LineLayer id="qabza-trail-casing" style={trailCasingStyle} />
          <LineLayer id="qabza-trail-line" style={trailLineStyle} />
        </ShapeSource>
      )}
      {showUserLocation && <LocationPuck pulsing={{ isEnabled: true }} />}
    </MapView>
  );
}
