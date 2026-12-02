import { describe, expect, it } from 'vitest';

import { directionsUrl, parseDirections } from './mapboxDirections';
import { RoutingError, routingProfileFor } from './routing';

const from = { latitude: 31.5, longitude: 74.3 };
const to = { latitude: 31.501, longitude: 74.31 };

describe('directionsUrl', () => {
  it('asks for one full GeoJSON path between the two points, lng first', () => {
    const url = new URL(directionsUrl([from, to], 'walking', 'pk.test'));
    expect(url.pathname).toBe(
      '/directions/v5/mapbox/walking/74.300000,31.500000;74.310000,31.501000',
    );
    expect(url.searchParams.get('geometries')).toBe('geojson');
    expect(url.searchParams.get('overview')).toBe('full');
    expect(url.searchParams.get('access_token')).toBe('pk.test');
  });

  it('takes every point of a multi-point path in order', () => {
    const url = new URL(directionsUrl([from, to, from], 'cycling', 'pk.test'));
    expect(url.pathname).toBe(
      '/directions/v5/mapbox/cycling/74.300000,31.500000;74.310000,31.501000;74.300000,31.500000',
    );
  });

  it('cycles by bike, everything else on foot', () => {
    expect(routingProfileFor('cycle')).toBe('cycling');
    expect(routingProfileFor('run')).toBe('walking');
    expect(routingProfileFor('walk')).toBe('walking');
  });
});

describe('parseDirections', () => {
  it('returns the first route as points', () => {
    const leg = parseDirections({
      code: 'Ok',
      routes: [
        {
          geometry: {
            type: 'LineString',
            coordinates: [
              [74.3, 31.5],
              [74.31, 31.501],
            ],
          },
        },
      ],
    });
    expect(leg).toEqual([from, to]);
  });

  it('treats NoRoute and an empty path as no route', () => {
    expect(() => parseDirections({ code: 'NoRoute', routes: [] })).toThrow(RoutingError);
    try {
      parseDirections({
        code: 'Ok',
        routes: [{ geometry: { type: 'LineString', coordinates: [[1, 2]] } }],
      });
      expect.unreachable();
    } catch (error) {
      expect((error as RoutingError).reason).toBe('noRoute');
    }
  });

  it('treats an unexpected body as the service being unavailable', () => {
    try {
      parseDirections('<html>');
      expect.unreachable();
    } catch (error) {
      expect((error as RoutingError).reason).toBe('unavailable');
    }
  });
});
