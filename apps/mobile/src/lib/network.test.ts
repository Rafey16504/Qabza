import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listen, getState } = vi.hoisted(() => ({
  listen: vi.fn<(listener: (state: object) => void) => void>(),
  getState: vi.fn<() => Promise<object>>(),
}));
vi.mock('expo-network', () => ({
  addNetworkStateListener: listen,
  getNetworkStateAsync: getState,
}));

describe('isOnlineState', () => {
  it('counts unknown as online and either "no" as offline', async () => {
    const { isOnlineState } = await import('./network');
    expect(isOnlineState({})).toBe(true);
    expect(isOnlineState({ isConnected: true, isInternetReachable: true })).toBe(true);
    expect(isOnlineState({ isConnected: false })).toBe(false);
    expect(isOnlineState({ isConnected: true, isInternetReachable: false })).toBe(false);
  });
});

describe('network watch', () => {
  beforeEach(() => {
    vi.resetModules();
    listen.mockReset();
    getState.mockReset().mockResolvedValue({ isConnected: true, isInternetReachable: true });
  });

  it('runs reconnect listeners only when going from offline to online', async () => {
    const { getReach, onReconnect } = await import('./network');
    const reconnected = vi.fn();
    onReconnect(reconnected);
    const emit = listen.mock.calls[0]?.[0];
    if (!emit) throw new Error('no listener');

    emit({ isConnected: true, isInternetReachable: true });
    expect(reconnected).not.toHaveBeenCalled();
    emit({ isConnected: false });
    expect(getReach()).toBe('offline');
    expect(reconnected).not.toHaveBeenCalled();
    emit({ isConnected: true, isInternetReachable: true });
    expect(getReach()).toBe('online');
    expect(reconnected).toHaveBeenCalledTimes(1);
  });

  it('starts one watch however many subscribe', async () => {
    const { getReach, onReconnect } = await import('./network');
    getReach();
    onReconnect(() => undefined);
    expect(listen).toHaveBeenCalledTimes(1);
    expect(getState).toHaveBeenCalledTimes(1);
  });

  it('marks the server unreachable when a request gets no answer, until one does', async () => {
    const { getReach, onReconnect, trackServerReach } = await import('./network');
    const reconnected = vi.fn();
    onReconnect(reconnected);
    const failing = trackServerReach(() => Promise.reject(new TypeError('Network request failed')));
    const answering = trackServerReach(() => Promise.resolve(new Response(null, { status: 400 })));
    const gateway = trackServerReach(() => Promise.resolve(new Response(null, { status: 522 })));

    await expect(failing('https://x')).rejects.toThrow();
    expect(getReach()).toBe('serverDown');
    await answering('https://x');
    expect(getReach()).toBe('online');
    expect(reconnected).toHaveBeenCalledTimes(1);
    await gateway('https://x');
    expect(getReach()).toBe('serverDown');
  });

  it("ignores the caller's own cancel and failures while offline", async () => {
    const { getReach, trackServerReach } = await import('./network');
    const failing = trackServerReach(() => Promise.reject(new Error('aborted')));
    const controller = new AbortController();
    controller.abort();
    await expect(failing('https://x', { signal: controller.signal })).rejects.toThrow();
    expect(getReach()).toBe('online');

    listen.mock.calls[0]?.[0]({ isConnected: false });
    await expect(failing('https://x')).rejects.toThrow();
    expect(getReach()).toBe('offline');
    listen.mock.calls[0]?.[0]({ isConnected: true, isInternetReachable: true });
    expect(getReach()).toBe('online');
  });
});
