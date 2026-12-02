// Crash reports must never carry a place (CODING_PRACTICES: never log raw coordinates). Sentry is told not to collect
// PII, screenshots or console output (telemetry.ts); this is the second net over everything that does go out.

/** A decimal with 4+ places reads as a coordinate (±11 m); also catches them inside JSON, WKT and GeoJSON text. */
const COORDINATE = /-?\d{1,3}\.\d{4,}/g;
/** Query strings can hold map bounds or filters (PostgREST GETs): keep the path, drop the query. */
const URL_QUERY = /(https?:\/\/[^\s?#"']+)\?[^\s#"']*/g;
const MAX_DEPTH = 12;

export function scrubText(text: string): string {
  return text.replace(URL_QUERY, '$1?[filtered]').replace(COORDINATE, '[coord]');
}

/** Deep copy of `value` with every string scrubbed and every non-integer number (a likely lat/lng) dropped. */
export function scrubValue<T>(value: T): T {
  return scrub(value, 0) as T;
}

function scrub(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return scrubText(value);
  if (typeof value === 'number') return Number.isInteger(value) ? value : '[number]';
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return '[deep]';
  if (Array.isArray(value)) return value.map((item) => scrub(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = KEEP_NUMBERS.has(key) ? item : scrub(item, depth + 1);
  }
  return out;
}

// Timing fields Sentry itself fills in (event and breadcrumb timestamps, span times): fractional but not places.
const KEEP_NUMBERS = new Set(['timestamp', 'start_timestamp']);
