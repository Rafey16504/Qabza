import { mapColors as schemeMapColors, type MapColors } from '@/theme';

// Our own basemaps, "Qabza Night" (indigo) and "Qabza Day" (pale lavender): one Mapbox style spec over Mapbox Streets
// v8 vector tiles, coloured per scheme from `mapColors` (attribution stays on in QabzaMap). Quiet land so territory is
// the strongest thing on screen; footpaths and parks are kept visible because that's where players move. Territory
// layers are inserted below `firstLabelLayerId`.

const roadClasses = {
  major: ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
  minor: [
    'street',
    'street_limited',
    'service',
    'motorway_link',
    'trunk_link',
    'primary_link',
    'secondary_link',
    'tertiary_link',
  ],
  path: ['path', 'pedestrian', 'track'],
};
const greenClasses = ['park', 'pitch', 'grass', 'wood', 'scrub', 'cemetery', 'golf_course'];

const byZoom = (stops: [number, number][]) => [
  'interpolate',
  ['exponential', 1.5],
  ['zoom'],
  ...stops.flat(),
];
const name = ['coalesce', ['get', 'name_en'], ['get', 'name']];
const labelFont = ['DIN Pro Medium', 'Arial Unicode MS Regular'];

export const firstLabelLayerId = 'road-label';

function mapStyle(styleName: string, mapColors: MapColors) {
  return {
    version: 8,
    name: styleName,
    glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
    sources: {
      streets: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' },
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': mapColors.land } },
      {
        id: 'green',
        type: 'fill',
        source: 'streets',
        'source-layer': 'landuse',
        filter: ['in', ['get', 'class'], ['literal', greenClasses]],
        paint: { 'fill-color': mapColors.park },
      },
      {
        id: 'national-park',
        type: 'fill',
        source: 'streets',
        'source-layer': 'landuse_overlay',
        paint: { 'fill-color': mapColors.park },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'streets',
        'source-layer': 'water',
        paint: { 'fill-color': mapColors.water },
      },
      {
        id: 'waterway',
        type: 'line',
        source: 'streets',
        'source-layer': 'waterway',
        paint: {
          'line-color': mapColors.water,
          'line-width': byZoom([
            [10, 1],
            [18, 8],
          ]),
        },
      },
      {
        id: 'building',
        type: 'fill',
        source: 'streets',
        'source-layer': 'building',
        minzoom: 14,
        paint: { 'fill-color': mapColors.building },
      },
      {
        id: 'road-path',
        type: 'line',
        source: 'streets',
        'source-layer': 'road',
        minzoom: 13,
        filter: ['in', ['get', 'class'], ['literal', roadClasses.path]],
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': mapColors.path,
          'line-width': byZoom([
            [13, 0.5],
            [18, 3],
          ]),
          'line-dasharray': [1, 1.5],
        },
      },
      {
        id: 'road-minor',
        type: 'line',
        source: 'streets',
        'source-layer': 'road',
        minzoom: 12,
        filter: ['in', ['get', 'class'], ['literal', roadClasses.minor]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': mapColors.roadMinor,
          'line-width': byZoom([
            [12, 0.5],
            [18, 10],
          ]),
        },
      },
      {
        id: 'road-major',
        type: 'line',
        source: 'streets',
        'source-layer': 'road',
        filter: ['in', ['get', 'class'], ['literal', roadClasses.major]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': mapColors.roadMajor,
          'line-width': byZoom([
            [8, 0.5],
            [18, 16],
          ]),
        },
      },
      {
        id: 'admin-boundary',
        type: 'line',
        source: 'streets',
        'source-layer': 'admin',
        filter: ['<=', ['get', 'admin_level'], 1],
        paint: { 'line-color': mapColors.boundary, 'line-dasharray': [3, 2], 'line-width': 1 },
      },
      {
        id: firstLabelLayerId,
        type: 'symbol',
        source: 'streets',
        'source-layer': 'road',
        minzoom: 14,
        filter: ['has', 'name'],
        layout: {
          'symbol-placement': 'line',
          'text-field': name,
          'text-font': labelFont,
          'text-size': byZoom([
            [14, 11],
            [18, 14],
          ]),
        },
        paint: {
          'text-color': mapColors.label,
          'text-halo-color': mapColors.labelHalo,
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'water-label',
        type: 'symbol',
        source: 'streets',
        'source-layer': 'natural_label',
        minzoom: 12,
        filter: [
          'in',
          ['get', 'class'],
          ['literal', ['bay', 'sea', 'ocean', 'water', 'reservoir']],
        ],
        layout: { 'text-field': name, 'text-font': labelFont, 'text-size': 12 },
        paint: { 'text-color': mapColors.waterLabel },
      },
      {
        id: 'place-label',
        type: 'symbol',
        source: 'streets',
        'source-layer': 'place_label',
        filter: ['in', ['get', 'class'], ['literal', ['settlement', 'settlement_subdivision']]],
        layout: {
          'text-field': name,
          'text-font': labelFont,
          'text-size': ['match', ['get', 'class'], 'settlement', 16, 13],
          'text-transform': [
            'match',
            ['get', 'class'],
            'settlement_subdivision',
            'uppercase',
            'none',
          ],
          'text-letter-spacing': ['match', ['get', 'class'], 'settlement_subdivision', 0.1, 0],
          'text-max-width': 8,
        },
        paint: {
          'text-color': mapColors.label,
          'text-halo-color': mapColors.labelHalo,
          'text-halo-width': 1.5,
        },
      },
    ],
  } as const;
}

export const qabzaNightStyle = mapStyle('Qabza Night', schemeMapColors.dark);
export const qabzaDayStyle = mapStyle('Qabza Day', schemeMapColors.light);
