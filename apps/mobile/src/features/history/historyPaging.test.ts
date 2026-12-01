import { describe, expect, it } from 'vitest';

import type { ActivitySummaryRow } from './historyApi';
import { mergeFirstPage } from './historyPaging';

const row = (
  id: string,
  startedAtMs: number,
  claimedM2: number | null = null,
): ActivitySummaryRow => ({
  id,
  type: 'walk',
  status: claimedM2 === null ? 'pending' : 'done',
  startedAtMs,
  movingS: 60,
  distanceM: 100,
  claimedM2,
  flags: [],
  name: null,
});

describe('mergeFirstPage', () => {
  const loaded = [row('d', 400), row('c', 300), row('b', 200), row('a', 100)];

  it('keeps loaded rows past the page, with new and updated rows on top', () => {
    const page = [row('e', 500), row('d', 400, 700)];
    expect(mergeFirstPage(loaded, page, false).map((a) => [a.id, a.claimedM2])).toEqual([
      ['e', null],
      ['d', 700],
      ['c', null],
      ['b', null],
      ['a', null],
    ]);
  });

  it('is just the page once the page holds everything', () => {
    expect(mergeFirstPage(loaded, [row('d', 400)], true).map((a) => a.id)).toEqual(['d']);
  });

  it('breaks start-time ties by id, like the server', () => {
    const tied = [row('z', 100), row('y', 100), row('x', 100)];
    expect(mergeFirstPage(tied, [row('z', 100)], false).map((a) => a.id)).toEqual(['z', 'y', 'x']);
  });

  it('handles an empty page', () => {
    expect(mergeFirstPage(loaded, [], true)).toEqual([]);
  });
});
