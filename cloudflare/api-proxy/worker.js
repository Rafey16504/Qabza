/**
 * Qabza API proxy: a Cloudflare Worker that forwards every request (Auth, PostgREST, Storage, Realtime WebSockets)
 * to the cloud Supabase project unchanged.
 *
 * Why: Jazz (Pakistan's largest mobile network) resets every connection to Supabase's addresses and supabase.com
 * (tested 2026-12-06), so the app must never talk to *.supabase.co directly. Cloudflare reaches Supabase from outside.
 *
 * Deployed by hand in the Cloudflare dashboard (Workers & Pages → qabza) at https://qabza.abdulrafey16504.workers.dev.
 * Paste this file there after a change. It stores and logs nothing. Free plan: 100,000 requests a day.
 */
const SUPABASE = 'https://ldobpcvhvavgdjfughjh.supabase.co';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = new URL(url.pathname + url.search, SUPABASE);
    return fetch(new Request(target, request));
  },
};
