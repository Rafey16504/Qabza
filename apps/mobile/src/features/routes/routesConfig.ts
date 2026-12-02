/** Planned-route tuning for the app (the server's limits live in private.route_config and @qabza/shared). */
export const routesConfig = {
  /** A snap request slower than this draws a straight leg instead. */
  snapTimeoutMs: 8000,
  /** The projected capture refreshes once the drawing has been still this long. */
  projectionDebounceMs: 700,
} as const;
