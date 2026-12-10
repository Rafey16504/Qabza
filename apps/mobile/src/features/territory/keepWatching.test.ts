import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepWatching, type WatchHandlers } from './keepWatching';

/** A fake watch: records each opened channel's handlers and whether it was stopped. */
function fakeOpen() {
  const opened: { handlers: WatchHandlers; stopped: boolean }[] = [];
  const open = (handlers: WatchHandlers) => {
    const entry = { handlers, stopped: false };
    opened.push(entry);
    return () => {
      entry.stopped = true;
    };
  };
  return { opened, open };
}

describe('keepWatching', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reopens a failed channel after a doubling wait and refreshes once it is live again', () => {
    const { opened, open } = fakeOpen();
    const onRecovered = vi.fn();
    const onError = vi.fn();
    keepWatching(open, { onRecovered, onError, firstRetryMs: 1_000, maxRetryMs: 3_000 });
    opened[0]?.handlers.onSubscribed();
    expect(onRecovered).not.toHaveBeenCalled();

    opened[0]?.handlers.onError(new Error('offline'));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(opened[0]?.stopped).toBe(true);
    vi.advanceTimersByTime(999);
    expect(opened).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(opened).toHaveLength(2);

    opened[1]?.handlers.onError(new Error('still offline'));
    vi.advanceTimersByTime(1_999);
    expect(opened).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(opened).toHaveLength(3);

    opened[2]?.handlers.onError(new Error('still offline'));
    vi.advanceTimersByTime(3_000); // capped, not 4 s
    expect(opened).toHaveLength(4);

    opened[3]?.handlers.onSubscribed();
    expect(onRecovered).toHaveBeenCalledTimes(1);
    // Live again: the next failure starts from the first wait.
    opened[3]?.handlers.onError(new Error('dropped'));
    vi.advanceTimersByTime(1_000);
    expect(opened).toHaveLength(5);
  });

  it('a late error or subscribe from a channel already replaced is ignored', () => {
    const { opened, open } = fakeOpen();
    const onRecovered = vi.fn();
    keepWatching(open, { onRecovered, onError: vi.fn(), firstRetryMs: 1_000 });
    opened[0]?.handlers.onError(new Error('a'));
    opened[0]?.handlers.onError(new Error('again'));
    vi.advanceTimersByTime(1_000);
    expect(opened).toHaveLength(2);
    opened[0]?.handlers.onSubscribed();
    expect(onRecovered).not.toHaveBeenCalled();
  });

  it('a channel failing before open returns is stopped too', () => {
    const stops: number[] = [];
    let n = 0;
    const open = (handlers: WatchHandlers) => {
      const id = n++;
      if (id === 0) handlers.onError(new Error('at once'));
      return () => {
        stops.push(id);
      };
    };
    keepWatching(open, { onRecovered: vi.fn(), onError: vi.fn(), firstRetryMs: 1_000 });
    expect(stops).toEqual([0]);
    vi.advanceTimersByTime(1_000);
    expect(n).toBe(2);
  });

  it('stopping cancels a pending reopen and closes the live channel', () => {
    const { opened, open } = fakeOpen();
    const stop = keepWatching(open, {
      onRecovered: vi.fn(),
      onError: vi.fn(),
      firstRetryMs: 1_000,
    });
    opened[0]?.handlers.onError(new Error('offline'));
    stop();
    vi.advanceTimersByTime(10_000);
    expect(opened).toHaveLength(1);

    const second = fakeOpen();
    const stopLive = keepWatching(second.open, { onRecovered: vi.fn(), onError: vi.fn() });
    stopLive();
    expect(second.opened[0]?.stopped).toBe(true);
  });
});
