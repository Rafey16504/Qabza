import { useCallback, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import {
  acceptFriend,
  fetchFriendCode,
  fetchFriends,
  removeFriendship,
  requestFriend,
  type Friend,
  type RequestResult,
} from './friendsApi';
import { useRemote } from '@/lib/useRemote';

export interface FriendsState {
  /** Null until loaded. */
  code: string | null;
  friends: Friend[] | null;
  loadFailed: boolean;
  /** The last accept / decline / remove failed. */
  actionFailed: boolean;
  refresh: () => void;
  /** Resolves with what the server did, or null when the request failed. */
  add: (code: string) => Promise<RequestResult | null>;
  accept: (friend: Friend) => Promise<void>;
  remove: (friend: Friend) => Promise<void>;
}

const loadAll = async () => {
  const [code, friends] = await Promise.all([fetchFriendCode(supabase), fetchFriends(supabase)]);
  return { code, friends };
};

const logLoadFailed = (error: unknown) => {
  logCode('Friends fetch failed', error);
};

/** The Friends screen's data and actions; every change reloads the list from the server. */
export function useFriends(): FriendsState {
  const { data, failed, refresh } = useRemote(loadAll, logLoadFailed);
  const [actionFailed, setActionFailed] = useState(false);

  const act = useCallback(
    async (action: () => Promise<unknown>) => {
      setActionFailed(false);
      try {
        await action();
      } catch (error: unknown) {
        logCode('Friend action failed', error);
        setActionFailed(true);
      }
      refresh();
    },
    [refresh],
  );

  const add = useCallback(
    async (code: string) => {
      try {
        const result = await requestFriend(supabase, code);
        refresh();
        return result;
      } catch (error: unknown) {
        logCode('Friend request failed', error);
        return null;
      }
    },
    [refresh],
  );

  const accept = useCallback(
    (friend: Friend) => act(() => acceptFriend(supabase, friend.playerId)),
    [act],
  );
  const remove = useCallback(
    (friend: Friend) => act(() => removeFriendship(supabase, friend.playerId)),
    [act],
  );

  return {
    code: data?.code ?? null,
    friends: data?.friends ?? null,
    loadFailed: failed,
    actionFailed,
    refresh,
    add,
    accept,
    remove,
  };
}
