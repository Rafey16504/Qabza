import { describe, expect, it } from 'vitest';

import { authStorageKey, parseStoredSession } from './storedSession';

describe('authStorageKey', () => {
  it("matches Supabase's default key for the project host", () => {
    expect(authStorageKey('https://api.qabza.example')).toBe('sb-api-auth-token');
    expect(authStorageKey('http://127.0.0.1:54321')).toBe('sb-127-auth-token');
  });
});

describe('parseStoredSession', () => {
  const session = {
    access_token: 'a',
    refresh_token: 'r',
    expires_at: 1,
    user: { id: 'u1', email: 'x' },
  };

  it('keeps a stored session as stored', () => {
    expect(parseStoredSession(JSON.stringify(session))).toEqual(session);
  });

  it('gives null for nothing, bad JSON or a non-session', () => {
    expect(parseStoredSession(null)).toBeNull();
    expect(parseStoredSession('{')).toBeNull();
    expect(parseStoredSession(JSON.stringify({ access_token: 'a' }))).toBeNull();
    expect(parseStoredSession(JSON.stringify({ ...session, user: {} }))).toBeNull();
  });
});
