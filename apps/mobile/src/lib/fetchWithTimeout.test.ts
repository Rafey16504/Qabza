import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchWithTimeout } from './fetchWithTimeout';

/** A fetch that never answers on its own and rejects once its signal aborts, like a blocked connection. */
function hangingFetch(): typeof fetch {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new Error('aborted'));
      });
    });
}

describe('fetchWithTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('aborts a request that gets no answer in time', async () => {
    const request = fetchWithTimeout(hangingFetch(), 1000)('https://example.test');
    const settled = expect(request).rejects.toThrow('aborted');
    await vi.advanceTimersByTimeAsync(1000);
    await settled;
  });

  it('returns an answer that arrives in time', async () => {
    const ok = new Response('ok');
    const response = await fetchWithTimeout(
      () => Promise.resolve(ok),
      1000,
    )('https://example.test');
    expect(response).toBe(ok);
  });

  it("still cancels on the caller's own signal", async () => {
    const outer = new AbortController();
    const request = fetchWithTimeout(hangingFetch(), 60_000)('https://example.test', {
      signal: outer.signal,
    });
    outer.abort();
    await expect(request).rejects.toThrow('aborted');
  });
});
