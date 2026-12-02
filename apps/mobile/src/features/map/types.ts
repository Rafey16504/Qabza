// Provider-neutral map types: nothing outside QabzaMap.tsx should know which map SDK draws the map.

import type { SkinId } from './skins';

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Basemap look, QABZA's own styles (qabzaMapStyle.ts). QabzaMap follows the colour scheme unless one is given. */
export type Basemap = 'night' | 'day';

/** A lng/lat box. */
export interface MapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** What the map shows: lng/lat bounds and the zoom level (Mapbox scale, 0 = whole world). */
export interface MapViewport extends MapBounds {
  zoom: number;
}

/** GeoJSON MultiPolygon coordinates: polygons → rings → [lng, lat] positions. */
export type MultiPolygonCoordinates = number[][][][];

/** A territory shape to draw. `key` identifies it in press callbacks. */
export interface MapTerritory {
  key: string;
  isMine: boolean;
  coordinates: MultiPolygonCoordinates;
  /** The owner's territory skin (a fill pattern over the colour); 'plain' draws none. */
  skin: SkinId;
}

/** A privacy zone to draw: a circle. `draft` is the one being placed (drawn bolder). */
export interface MapZone {
  key: string;
  center: LatLng;
  radiusM: number;
  draft?: boolean;
}

/** A planned route to draw: one or more lines (privacy zones can cut it). `selected` draws it bolder. */
export interface MapPlannedRoute {
  key: string;
  lines: LatLng[][];
  selected?: boolean;
}
