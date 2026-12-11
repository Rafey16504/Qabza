import { describe, expect, it } from 'vitest';

import { summarizeFixTiming } from './fixTiming';

describe('summarizeFixTiming', () => {
  it('sees one fix a second as single fixes a second apart', () => {
    const batches = [0, 1000, 2000, 3000].map((t) => ({ arrivedAtMs: t + 40, fixTimesMs: [t] }));
    expect(summarizeFixTiming(batches)).toEqual({
      batches: 4,
      fixes: 4,
      maxBatch: 1,
      arrivalGapP50Ms: 1000,
      arrivalGapMaxMs: 1000,
      fixGapP50Ms: 1000,
      fixGapMaxMs: 1000,
    });
  });

  it('sees bursts: three fixes every three seconds', () => {
    const batches = [0, 3000].map((t) => ({
      arrivedAtMs: t + 3000,
      fixTimesMs: [t + 1000, t + 2000, t + 3000],
    }));
    const summary = summarizeFixTiming(batches);
    expect(summary.maxBatch).toBe(3);
    expect(summary.arrivalGapP50Ms).toBe(3000);
    expect(summary.fixGapP50Ms).toBe(1000);
  });

  it('copes with nothing', () => {
    expect(summarizeFixTiming([]).maxBatch).toBe(0);
  });
});
