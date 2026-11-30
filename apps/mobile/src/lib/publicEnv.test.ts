import { describe, expect, it } from 'vitest';

import { parsePublicEnv } from './publicEnv';

const supabase = {
  EXPO_PUBLIC_SUPABASE_URL: 'http://10.0.2.2:54321',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
};

describe('parsePublicEnv', () => {
  it('treats blank optional values as unset', () => {
    expect(parsePublicEnv({ ...supabase, EXPO_PUBLIC_MAPBOX_TOKEN: '' })).toEqual(supabase);
  });

  it('accepts valid values', () => {
    const parsed = parsePublicEnv({ ...supabase, EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.test' });
    expect(parsed.EXPO_PUBLIC_SUPABASE_URL).toBe('http://10.0.2.2:54321');
  });

  it('requires the Supabase URL and key, blank counting as missing', () => {
    expect(() => parsePublicEnv({ EXPO_PUBLIC_SUPABASE_URL: '' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });

  it('names the bad variable without echoing its value', () => {
    const secretLike = 'sk.should-never-be-public';
    const run = () => parsePublicEnv({ ...supabase, EXPO_PUBLIC_MAPBOX_TOKEN: secretLike });
    expect(run).toThrow(/EXPO_PUBLIC_MAPBOX_TOKEN/);
    expect(run).not.toThrow(new RegExp(secretLike));
  });
});
