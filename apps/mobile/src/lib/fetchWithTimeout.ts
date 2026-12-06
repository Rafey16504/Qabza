/** Supabase requests give up after this long, so a blocked or dead connection shows an error instead of loading forever
 * (React Native's Android HTTP client has no timeout of its own). Long enough for a trail upload on slow mobile data. */
export const requestTimeoutMs = 30_000;

/** Wraps `fetch` so each request is aborted once `timeoutMs` passes before the response arrives. A caller's own
 * signal still cancels it. */
export function fetchWithTimeout(fetchImpl: typeof fetch, timeoutMs: number): typeof fetch {
  return async (input, init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    const outer = init?.signal;
    if (outer) {
      if (outer.aborted) controller.abort();
      else
        outer.addEventListener(
          'abort',
          () => {
            controller.abort();
          },
          { once: true },
        );
    }
    try {
      return await fetchImpl(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };
}
