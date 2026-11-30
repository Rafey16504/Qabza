import { describe, expect, it } from 'vitest';

import { displayNameSchema } from './profile';

describe('displayNameSchema', () => {
  it('trims surrounding whitespace', () => {
    expect(displayNameSchema.parse('  Rafey  ')).toBe('Rafey');
  });

  it('accepts 1 and 40 characters', () => {
    expect(displayNameSchema.safeParse('A').success).toBe(true);
    expect(displayNameSchema.safeParse('a'.repeat(40)).success).toBe(true);
  });

  it('accepts non-Latin names', () => {
    expect(displayNameSchema.parse('قبضہ')).toBe('قبضہ');
  });

  it.each([
    ['empty', ''],
    ['whitespace only', '   '],
    ['41 characters', 'a'.repeat(41)],
  ])('rejects %s', (_label, value) => {
    expect(displayNameSchema.safeParse(value).success).toBe(false);
  });
});
