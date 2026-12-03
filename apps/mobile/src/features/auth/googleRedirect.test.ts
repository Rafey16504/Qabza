import { describe, expect, it } from 'vitest';

import { parseGoogleRedirect } from './googleRedirect';

describe('parseGoogleRedirect', () => {
  it('reads the PKCE code', () => {
    expect(parseGoogleRedirect('qabza://auth-callback?code=abc%2D1')).toEqual({
      kind: 'code',
      code: 'abc-1',
    });
  });

  it('finds the code among other parameters and ignores a fragment', () => {
    expect(parseGoogleRedirect('qabza://auth-callback?state=x&code=c1#_=_')).toEqual({
      kind: 'code',
      code: 'c1',
    });
  });

  it('treats an error or a missing code as an error', () => {
    expect(parseGoogleRedirect('qabza://auth-callback?error=access_denied')).toEqual({
      kind: 'error',
    });
    expect(parseGoogleRedirect('qabza://auth-callback')).toEqual({ kind: 'error' });
    expect(parseGoogleRedirect('qabza://auth-callback?code=')).toEqual({ kind: 'error' });
  });
});
