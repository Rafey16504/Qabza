/**
 * How fixes reach the recorder: batch sizes, the gap between batches (device clock) and between fixes (their own
 * time). Counts and milliseconds only, never a position. Logged once per `batchesPerLog` batches, so a device log
 * (logcat, idevicesyslog) shows whether a platform hands fixes over in bursts.
 */
export interface FixBatch {
  arrivedAtMs: number;
  fixTimesMs: readonly number[];
}

export interface FixTimingSummary {
  batches: number;
  fixes: number;
  maxBatch: number;
  arrivalGapP50Ms: number;
  arrivalGapMaxMs: number;
  fixGapP50Ms: number;
  fixGapMaxMs: number;
}

const batchesPerLog = 60;

function percentile(sorted: readonly number[], share: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;
}

function gaps(values: readonly number[]): number[] {
  return values
    .slice(1)
    .map((value, index) => value - (values[index] ?? value))
    .sort((a, b) => a - b);
}

export function summarizeFixTiming(batches: readonly FixBatch[]): FixTimingSummary {
  const arrivals = gaps(batches.map((batch) => batch.arrivedAtMs));
  const fixGaps = gaps(batches.flatMap((batch) => batch.fixTimesMs));
  return {
    batches: batches.length,
    fixes: batches.reduce((sum, batch) => sum + batch.fixTimesMs.length, 0),
    maxBatch: Math.max(0, ...batches.map((batch) => batch.fixTimesMs.length)),
    arrivalGapP50Ms: percentile(arrivals, 0.5),
    arrivalGapMaxMs: arrivals.at(-1) ?? 0,
    fixGapP50Ms: percentile(fixGaps, 0.5),
    fixGapMaxMs: fixGaps.at(-1) ?? 0,
  };
}

let pending: FixBatch[] = [];

export function noteFixBatch(fixTimesMs: readonly number[], arrivedAtMs = Date.now()): void {
  if (fixTimesMs.length === 0) return;
  pending.push({ arrivedAtMs, fixTimesMs });
  if (pending.length < batchesPerLog) return;
  const summary = summarizeFixTiming(pending);
  pending = [pending.at(-1) ?? { arrivedAtMs, fixTimesMs }];
  console.info(`[qabza-fixes] ${JSON.stringify(summary)}`);
}
