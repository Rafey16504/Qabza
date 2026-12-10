import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { autoName, partOfDay } from './autoName';

const at = (hour: number) => new Date(2026, 11, 1, hour, 30).getTime();

describe('partOfDay', () => {
  it.each([
    [4, 'night'],
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [16, 'afternoon'],
    [17, 'evening'],
    [20, 'evening'],
    [21, 'night'],
    [0, 'night'],
  ] as const)('%i:00 is %s', (hour, part) => {
    expect(partOfDay(hour)).toBe(part);
  });
});

describe('autoName', () => {
  it('names by local start time and type, in the chosen language', () => {
    expect(autoName(at(18), 'run', en)).toBe('Evening run');
    expect(autoName(at(7), 'cycle', en)).toBe('Morning ride');
    expect(autoName(at(13), 'hybrid', en)).toBe('Afternoon hybrid');
    expect(autoName(at(18), 'run', ur)).toBe('شام کی دوڑ');
  });
});
