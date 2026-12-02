import { describe, expect, it } from 'vitest';

import { parseFriends } from './friendsApi';

const id = '11111111-1111-4111-8111-111111111111';

describe('parseFriends', () => {
  it('maps friends and requests', () => {
    expect(
      parseFriends([
        { player_id: id, display_name: 'Ayesha', avatar_path: null, state: 'incoming', since: 'x' },
      ]),
    ).toEqual([{ playerId: id, displayName: 'Ayesha', avatarPath: null, state: 'incoming' }]);
  });

  it('drops malformed rows', () => {
    expect(
      parseFriends([
        { player_id: 'nope', display_name: 'A', avatar_path: null, state: 'friend' },
        { player_id: id, display_name: '', avatar_path: null, state: 'friend' },
        { player_id: id, display_name: 'A', avatar_path: null, state: 'blocked' },
      ]),
    ).toEqual([]);
    expect(parseFriends(undefined)).toEqual([]);
  });
});
