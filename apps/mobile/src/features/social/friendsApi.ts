import { z } from 'zod';

import type { QabzaClient } from '@/lib/supabase';

// Friends by invite code (public.my_friend_code / request_friend / accept_friend / my_friends; removal is an RLS
// delete on public.friendships). Plain functions that take the client.

export type FriendState = 'friend' | 'incoming' | 'outgoing';

export interface Friend {
  playerId: string;
  displayName: string;
  /** Storage path of their picture in the avatars bucket, or null. */
  avatarPath: string | null;
  state: FriendState;
}

export const requestResults = [
  'sent',
  'accepted',
  'already_sent',
  'already_friends',
  'not_found',
  'self',
  'too_many',
] as const;
export type RequestResult = (typeof requestResults)[number];

const friendRow = z.object({
  player_id: z.uuid(),
  display_name: z.string().min(1),
  avatar_path: z.string().min(1).nullable(),
  state: z.enum(['friend', 'incoming', 'outgoing']),
});

/** Parses my_friends; malformed rows are dropped. */
export function parseFriends(data: unknown): Friend[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = friendRow.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      {
        playerId: r.player_id,
        displayName: r.display_name,
        avatarPath: r.avatar_path,
        state: r.state,
      },
    ];
  });
}

export async function fetchFriendCode(client: QabzaClient): Promise<string> {
  const { data, error } = await client.rpc('my_friend_code');
  if (error) throw error;
  return z.string().min(1).parse(data);
}

export async function fetchFriends(client: QabzaClient): Promise<Friend[]> {
  const { data, error } = await client.rpc('my_friends');
  if (error) throw error;
  return parseFriends(data);
}

/** Sends a request to the code's owner (or accepts theirs). The code should already be normalised. */
export async function requestFriend(client: QabzaClient, code: string): Promise<RequestResult> {
  const { data, error } = await client.rpc('request_friend', { p_code: code });
  if (error) throw error;
  return z.enum(requestResults).parse(data);
}

/** Accepts a request the player sent to us. False when there was none (already handled elsewhere). */
export async function acceptFriend(client: QabzaClient, playerId: string): Promise<boolean> {
  const { data, error } = await client.rpc('accept_friend', { p_requester: playerId });
  if (error) throw error;
  return data;
}

/**
 * Removes a friend, declines their request or cancels ours: the one row between us and them. RLS only lets a player
 * delete rows they are part of, so matching the other player on either side finds exactly that pair.
 */
export async function removeFriendship(client: QabzaClient, playerId: string): Promise<void> {
  const id = z.uuid().parse(playerId);
  const { error } = await client
    .from('friendships')
    .delete()
    .or(`requester_id.eq.${id},addressee_id.eq.${id}`);
  if (error) throw error;
}
