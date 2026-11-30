// Provider-neutral map types: nothing outside QabzaMap.tsx should know which map SDK draws the map.

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Basemap look. 'outdoors' (paths, parks, terrain) to start; the custom Qabza style arrives in step 15. */
export type Basemap = 'outdoors';
