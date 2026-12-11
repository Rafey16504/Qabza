import type { LatLng } from './types';

// Plain map types as GeoJSON for the map's sources (QabzaMap, LiveTrailLayers).

export const toPosition = ({ longitude, latitude }: LatLng): [number, number] => [
  longitude,
  latitude,
];

export function pointsCollection(points: LatLng[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: points.map((point) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: toPosition(point) },
    })),
  };
}

export function trailCollection(trail: LatLng[] | LatLng[][] = []): GeoJSON.FeatureCollection {
  const lines = asLines(trail).filter((line) => line.length >= 2);
  return {
    type: 'FeatureCollection',
    features: lines.map((line) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: line.map(toPosition) },
    })),
  };
}

/** A trail given as one line or as several, as lines. */
export function asLines(trail: LatLng[] | LatLng[][] = []): LatLng[][] {
  return isSegmented(trail) ? trail : [trail];
}

function isSegmented(trail: LatLng[] | LatLng[][]): trail is LatLng[][] {
  return Array.isArray(trail[0]);
}
