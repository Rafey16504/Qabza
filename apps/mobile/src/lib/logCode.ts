/** Logs a failure's error code only: payloads can hold trail data. */
export function logCode(message: string, error: unknown): void {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  console.warn(message, code);
  failureSink?.(message, code);
}

type FailureSink = (message: string, code: unknown) => void;
let failureSink: FailureSink | undefined;

/** Crash reports (telemetry.ts) register here, so this module stays free of native imports for unit tests. */
export function setFailureSink(sink: FailureSink): void {
  failureSink = sink;
}
