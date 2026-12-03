// Pure: reads the redirect Supabase sends back after Google's page (no RN imports, so it runs in unit tests).

export type GoogleRedirect = { kind: 'code'; code: string } | { kind: 'error' };

/** `qabza://auth-callback?code=…` → the code; `?error=…` or anything else → an error (no detail kept). */
export function parseGoogleRedirect(url: string): GoogleRedirect {
  const query = url.split('#')[0]?.split('?')[1] ?? '';
  for (const pair of query.split('&')) {
    const [key, value] = pair.split('=');
    if (key === 'code' && value) return { kind: 'code', code: decodeURIComponent(value) };
  }
  return { kind: 'error' };
}
