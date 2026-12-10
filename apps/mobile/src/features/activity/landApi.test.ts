import { describe, expect, it } from 'vitest';

import { parseCellsRows } from './landApi';

describe('parseCellsRows', () => {
  it('turns the one row of arrays into cell keys', () => {
    expect([...parseCellsRows([{ cx: [1, -2], cy: [3, 4] }])]).toEqual(['1,3', '-2,4']);
  });

  it('gives no cells for malformed or mismatched rows', () => {
    expect(parseCellsRows(null).size).toBe(0);
    expect(parseCellsRows([{ cx: [1], cy: [] }]).size).toBe(0);
    expect(parseCellsRows([{ cx: ['1'], cy: [2] }]).size).toBe(0);
  });
});
