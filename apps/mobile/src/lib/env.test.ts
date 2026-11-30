import { describe, expect, it } from 'vitest';

import { parsePublicEnv } from './env';

describe('parsePublicEnv', () => {
  it('treats blank values as unset', () => {
    expect(parsePublicEnv({ EXPO_PUBLIC_SUPABASE_URL: '', EXPO_PUBLIC_MAPBOX_TOKEN: '' })).toEqual(
      {},
    );
  });

  it('accepts valid values', () => {
    const parsed = parsePublicEnv({
      EXPO_PUBLIC_SUPABASE_URL: 'http://10.0.2.2:54321',
      EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.test',
    });
    expect(parsed.EXPO_PUBLIC_SUPABASE_URL).toBe('http://10.0.2.2:54321');
  });

  it('names the bad variable without echoing its value', () => {
    const secretLike = 'sk.should-never-be-public';
    const run = () => parsePublicEnv({ EXPO_PUBLIC_MAPBOX_TOKEN: secretLike });
    expect(run).toThrow(/EXPO_PUBLIC_MAPBOX_TOKEN/);
    expect(run).not.toThrow(new RegExp(secretLike));
  });
});
