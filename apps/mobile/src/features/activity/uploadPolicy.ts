import { recorderConfig } from './recorderConfig';

// Postgres error codes public.upload_activity raises for a trail it will never accept (bad values, failed checks).
// Anything else (no network, timeouts, an expired session, server errors) is worth retrying.
const permanentCodes = new Set(['22023', '22P02', '22003', '23502', '23514']);

export function isPermanentUploadError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) return false;
  return typeof error.code === 'string' && permanentCodes.has(error.code);
}

/** Wait before retry number `attempts` (1 = first retry): doubling from the base, capped. */
export function retryDelayMs(attempts: number): number {
  const exponent = Math.max(0, attempts - 1);
  return Math.min(
    recorderConfig.uploadRetryMaxMs,
    recorderConfig.uploadRetryBaseMs * 2 ** exponent,
  );
}
