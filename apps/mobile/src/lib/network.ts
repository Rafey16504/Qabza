import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';

import { logCode } from './logCode';

// The one place that knows whether Qabza can reach its server (step 36):
// - 'offline': the phone reports no network or no internet (expo-network);
// - 'serverDown': the phone is online but Supabase requests fail to arrive (the proxy or server is down, a network
//   that blocks it), seen through `trackServerReach` around the Supabase client's fetch; any answer clears it;
// - 'online': otherwise, and until the first answer, so nothing waits on this.
// Reconnect listeners run when the state goes back to 'online' (the upload queues retry then, not only on backoff).

export type Reach = 'online' | 'offline' | 'serverDown';

type NetworkLike = Pick<Network.NetworkState, 'isConnected' | 'isInternetReachable'>;

/** False only when the phone reports no connection or no internet; unknown counts as online. */
export function isOnlineState(state: NetworkLike): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

let phoneOnline = true;
let serverDown = false;
let reach: Reach = 'online';
let watching = false;
const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

function update(): void {
  const next: Reach = !phoneOnline ? 'offline' : serverDown ? 'serverDown' : 'online';
  if (next === reach) return;
  reach = next;
  for (const listener of listeners) listener();
  if (next === 'online') for (const listener of reconnectListeners) listener();
}

function applyNetwork(state: NetworkLike): void {
  const next = isOnlineState(state);
  if (next === phoneOnline) return;
  phoneOnline = next;
  // A new connection gets a fresh chance: the next request tells whether the server answers.
  if (next) serverDown = false;
  update();
}

function watch(): void {
  if (watching) return;
  watching = true;
  Network.addNetworkStateListener(applyNetwork);
  Network.getNetworkStateAsync().then(applyNetwork, (error: unknown) => {
    logCode('Network state read failed', error);
  });
}

export function getReach(): Reach {
  watch();
  return reach;
}

function subscribe(listener: () => void): () => void {
  watch();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Runs `listener` each time Qabza can reach its server again; returns the unsubscribe. */
export function onReconnect(listener: () => void): () => void {
  watch();
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

export function useReach(): Reach {
  return useSyncExternalStore(subscribe, getReach);
}

/** True while the phone has a connection (or hasn't said yet), whether or not the server answers. */
export function useOnline(): boolean {
  return useReach() !== 'offline';
}

/** Gateway answers that mean the server behind the proxy didn't respond (Cloudflare uses 52x). */
function isUnreachableStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504 || (status >= 520 && status <= 530);
}

function noteServer(down: boolean): void {
  if (down === serverDown) return;
  serverDown = down;
  update();
}

/** Wraps the Supabase client's fetch: a request that never gets an answer marks the server unreachable. */
export function trackServerReach(fetchImpl: typeof fetch): typeof fetch {
  return async (input, init) => {
    watch();
    try {
      const response = await fetchImpl(input, init);
      noteServer(isUnreachableStatus(response.status));
      return response;
    } catch (error) {
      // The caller's own cancel says nothing about the server; offline is already its own state.
      if (!init?.signal?.aborted && phoneOnline) noteServer(true);
      throw error;
    }
  };
}
