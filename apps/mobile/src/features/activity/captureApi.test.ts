import { describe, expect, it } from 'vitest';

import { parseCaptureRow } from './captureApi';

const row = {
  status: 'done',
  covered_m2: 3000,
  new_m2: 2000,
  taken_m2: 1000,
  too_late_m2: 500,
  loop_area_m2: 0,
  flags: ['vehicle_speed'],
};

describe('parseCaptureRow', () => {
  it('maps a final row to a result', () => {
    expect(parseCaptureRow(row)).toEqual({
      status: 'done',
      coveredM2: 3000,
      newM2: 2000,
      takenM2: 1000,
      tooLateM2: 500,
      loopAreaM2: 0,
      flags: ['vehicle_speed'],
    });
    expect(parseCaptureRow({ ...row, status: 'failed' })?.status).toBe('failed');
  });

  it('ignores missing, partial and not-yet-final rows', () => {
    expect(parseCaptureRow(null)).toBeNull();
    expect(parseCaptureRow({})).toBeNull();
    expect(parseCaptureRow({ ...row, new_m2: '2000' })).toBeNull();
    expect(parseCaptureRow({ ...row, status: 'processing' })).toBeNull();
    expect(parseCaptureRow({ ...row, flags: undefined })).toBeNull();
  });
});
