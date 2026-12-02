import { describe, expect, it } from 'vitest';

import { parsePublicEnv, parsePublicEnvLoosely } from './publicEnv';

const valid = {
  EXPO_PUBLIC_SUPABASE_URL: 'http://10.0.2.2:54321',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.test',
};

describe('parsePublicEnv', () => {
  it('accepts valid values', () => {
    expect(parsePublicEnv(valid)).toEqual(valid);
  });

  it('requires every variable, blank counting as missing', () => {
    expect(() =>
      parsePublicEnv({
        EXPO_PUBLIC_SUPABASE_URL: '',
        EXPO_PUBLIC_MAPBOX_TOKEN: '',
      }),
    ).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, EXPO_PUBLIC_MAPBOX_TOKEN/,
    );
  });

  it('requires the Mapbox token on its own', () => {
    expect(() => parsePublicEnv({ ...valid, EXPO_PUBLIC_MAPBOX_TOKEN: undefined })).toThrow(
      /^Invalid app env: EXPO_PUBLIC_MAPBOX_TOKEN\./,
    );
  });

  it('rejects a secret Mapbox token, naming the variable without echoing its value', () => {
    const secretLike = 'sk.should-never-be-public';
    const run = () => parsePublicEnv({ ...valid, EXPO_PUBLIC_MAPBOX_TOKEN: secretLike });
    expect(run).toThrow(/EXPO_PUBLIC_MAPBOX_TOKEN/);
    expect(run).not.toThrow(new RegExp(secretLike));
  });

  it('leaves the optional step-27 features off when blank, and checks them when set', () => {
    const blank = {
      ...valid,
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '',
      EXPO_PUBLIC_SENTRY_DSN: '',
      EXPO_PUBLIC_APPLE_SIGN_IN: '',
    };
    expect(parsePublicEnv(blank)).toEqual(valid);
    expect(() => parsePublicEnv({ ...valid, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'abc' })).toThrow(
      /EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/,
    );
    expect(() => parsePublicEnv({ ...valid, EXPO_PUBLIC_APPLE_SIGN_IN: 'yes' })).toThrow(
      /EXPO_PUBLIC_APPLE_SIGN_IN/,
    );
  });

  it('loosely accepts missing values but still rejects a bad one', () => {
    expect(parsePublicEnvLoosely({})).toEqual({});
    expect(() => parsePublicEnvLoosely({ EXPO_PUBLIC_MAPBOX_TOKEN: 'sk.x' })).toThrow(
      /EXPO_PUBLIC_MAPBOX_TOKEN/,
    );
  });
});
