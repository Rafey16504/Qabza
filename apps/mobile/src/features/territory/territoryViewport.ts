import type { MapViewport } from '@/features/map/types';

/** The server returns shapes for the viewport grown by this share of its size on every side. */
export const serverMarginShare = 0.25;
/** A zoom change bigger than this changes the simplification enough to fetch again. */
const zoomStep = 0.75;

/**
 * Whether the map moved far enough from the last fetched viewport to need new shapes: it left the area the last
 * fetch covered (viewport + server margin) or zoomed by more than a step. Keeps a camera that follows a walking
 * player from refetching every few metres.
 */
export function needsRefetch(fetched: MapViewport | null, next: MapViewport): boolean {
  if (fetched === null) return true;
  if (Math.abs(next.zoom - fetched.zoom) > zoomStep) return true;
  const padLng = (fetched.east - fetched.west) * serverMarginShare;
  const padLat = (fetched.north - fetched.south) * serverMarginShare;
  return (
    next.west < fetched.west - padLng ||
    next.east > fetched.east + padLng ||
    next.south < fetched.south - padLat ||
    next.north > fetched.north + padLat
  );
}
