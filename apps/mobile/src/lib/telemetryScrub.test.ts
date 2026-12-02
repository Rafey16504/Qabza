import { describe, expect, it } from 'vitest';

import { scrubText, scrubValue } from './telemetryScrub';

describe('scrubText', () => {
  it('removes coordinates in plain text, JSON and WKT', () => {
    expect(scrubText('fix at 31.520370, 74.358749')).toBe('fix at [coord], [coord]');
    expect(scrubText('{"lat":31.5204,"lng":-74.3587}')).toBe('{"lat":[coord],"lng":[coord]}');
    expect(scrubText('POINT(74.3587490 31.5203700)')).toBe('POINT([coord] [coord])');
  });

  it('keeps short decimals and integers (versions, counts, durations)', () => {
    expect(scrubText('SDK 58.0.1 took 1.25 s for 300 cells')).toBe(
      'SDK 58.0.1 took 1.25 s for 300 cells',
    );
  });

  it('drops URL query strings but keeps the path', () => {
    expect(
      scrubText(
        'GET https://x.supabase.co/rest/v1/rpc/territories_in_view?west=74.3&south=31.5 500',
      ),
    ).toBe('GET https://x.supabase.co/rest/v1/rpc/territories_in_view?[filtered] 500');
  });
});

describe('scrubValue', () => {
  it('walks nested events, dropping fractional numbers but keeping timestamps', () => {
    const event = {
      timestamp: 1764700000.123,
      message: 'upload failed near 31.52037,74.35874',
      breadcrumbs: [{ timestamp: 1764700000.5, data: { latitude: 31.52, count: 3 } }],
      extra: { route: [[74.35874, 31.52037]] },
    };
    expect(scrubValue(event)).toEqual({
      timestamp: 1764700000.123,
      message: 'upload failed near [coord],[coord]',
      breadcrumbs: [{ timestamp: 1764700000.5, data: { latitude: '[number]', count: 3 } }],
      extra: { route: [['[number]', '[number]']] },
    });
  });

  it('does not change the input', () => {
    const input = { message: '31.520370' };
    scrubValue(input);
    expect(input.message).toBe('31.520370');
  });
});
