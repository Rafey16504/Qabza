/** Logs a failure's error code only: payloads can hold trail data. */
export function logCode(message: string, error: unknown): void {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  console.warn(message, code);
}
