import { describe, expect, it } from 'vitest';

import { formatFriendCode, friendCodeSchema, normalizeFriendCode } from './friendCode';

describe('friend codes', () => {
  it('normalises case, spaces and dashes', () => {
    expect(normalizeFriendCode(' abcd-efgh ')).toBe('ABCDEFGH');
    expect(friendCodeSchema.parse('wxyz 2345')).toBe('WXYZ2345');
  });

  it('refuses look-alike characters and wrong lengths', () => {
    expect(friendCodeSchema.safeParse('ABCDEFG0').success).toBe(false);
    expect(friendCodeSchema.safeParse('ABCDEFGI').success).toBe(false);
    expect(friendCodeSchema.safeParse('ABCDEFG').success).toBe(false);
    expect(friendCodeSchema.safeParse('ABCDEFGHJ').success).toBe(false);
  });

  it('shows a code in two groups that normalise back', () => {
    expect(formatFriendCode('ABCDEFGH')).toBe('ABCD-EFGH');
    expect(normalizeFriendCode(formatFriendCode('ABCDEFGH'))).toBe('ABCDEFGH');
  });
});
