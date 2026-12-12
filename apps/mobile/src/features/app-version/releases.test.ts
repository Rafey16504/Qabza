import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import { releaseDay, releases } from './releases';

const parts = (version: string) => version.split('.').map(Number);
const newer = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i += 1) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
};

describe('releases', () => {
  it("starts with app.config.ts's version, so each new version brings its notes", () => {
    const config = readFileSync(join(__dirname, '../../../app.config.ts'), 'utf8');
    const version = /\bversion: '(\d+\.\d+\.\d+)'/.exec(config)?.[1];
    expect(releases[0]?.version).toBe(version);
  });

  it('stays 0.x until launch (1.0.0)', () => {
    for (const release of releases) expect(release.version.startsWith('0.')).toBe(true);
  });

  it('lists each version once, newest first, with a real date', () => {
    for (let i = 1; i < releases.length; i += 1) {
      const [later, earlier] = [releases[i - 1], releases[i]];
      if (!later || !earlier) throw new Error('missing release');
      expect(newer(later.version, earlier.version)).toBe(true);
      expect(later.date >= earlier.date).toBe(true);
    }
    for (const { date } of releases) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const { monthIndex, day } = releaseDay(date);
      expect(monthIndex).toBeGreaterThanOrEqual(0);
      expect(monthIndex).toBeLessThan(12);
      expect(day).toBeGreaterThan(0);
    }
  });

  it('has notes for every version and no notes without a version', () => {
    expect(Object.keys(en.appVersion.notes).sort()).toEqual(releases.map((r) => r.version).sort());
    for (const { version } of releases)
      expect(en.appVersion.notes[version].length).toBeGreaterThan(0);
  });

  it('keeps notes in plain words for players (no step numbers, files or tech terms)', () => {
    const tech = /\b(step \d+|B\d+|EAS|SQLite|GPS fix|Expo|\.tsx?|server|bug)\b/i;
    for (const lines of Object.values(en.appVersion.notes)) {
      for (const line of lines) expect(line).not.toMatch(tech);
    }
  });

  it('reads a date without the time zone moving its day', () => {
    expect(releaseDay('2026-12-12')).toEqual({ day: 12, monthIndex: 11, year: 2026 });
  });
});
