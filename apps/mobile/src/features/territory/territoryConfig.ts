// Territory layer tuning in one place (units in names).
export const territoryConfig = {
  /** Below this zoom the view is too wide to load shapes for (the server also caps the viewport at 25 km). */
  minZoom: 12,
  /** Wait this long after the map stops moving before fetching, so a fling or a quick re-pan sends one request. */
  refetchDebounceMs: 300,
  /**
   * The recorder fetches its view grown by this share of its size on every side (step 46), so a camera following the
   * player refetches after about a screen's width of travel instead of a quarter. Same data per kilometre, a quarter
   * of the requests (each one wakes the radio).
   */
  recordPrefetchShare: 0.5,
  /** Close in, a share of the view is only a few metres: every fetch reaches at least this far past the view. */
  prefetchMinPadM: 400,
  /** Below this zoom the grown view could pass the server's 25 km limit, so it isn't grown. */
  prefetchMinZoom: 14,
} as const;
