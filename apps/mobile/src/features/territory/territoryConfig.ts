// Territory layer tuning in one place (units in names).
export const territoryConfig = {
  /** Below this zoom the view is too wide to load shapes for (the server also caps the viewport at 25 km). */
  minZoom: 12,
  /** Wait this long after the map stops moving before fetching, so a fling or a quick re-pan sends one request. */
  refetchDebounceMs: 300,
} as const;
