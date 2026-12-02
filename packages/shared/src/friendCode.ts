import { z } from 'zod';

// Friend invite codes (private.friend_codes): 8 characters from an alphabet without 0/O/1/I/L, so a code read aloud
// or typed from a screenshot can't be mistaken. The server normalises the same way (upper case, no spaces or dashes).

export const friendCodeLength = 8;

/** Upper case, without the spaces and dashes people add when they copy or read a code out. */
export function normalizeFriendCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

export const friendCodeSchema = z
  .string()
  .transform(normalizeFriendCode)
  .pipe(z.string().regex(/^[A-HJKMNP-Z2-9]{8}$/));

/** A code shown in two groups of four (ABCD-EFGH), easier to read out; normalising removes the dash. */
export function formatFriendCode(code: string): string {
  return code.length === friendCodeLength ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
