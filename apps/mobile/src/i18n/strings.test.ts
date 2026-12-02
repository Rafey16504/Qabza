import { describe, expect, it } from 'vitest';

import { en } from './strings/en';
import { ur } from './strings/ur';

// The typecheck already makes ur.ts have every key of en.ts; these check what types can't: list lengths, that every
// string (and every sentence a function builds) is non-empty, and that Urdu is actually in Urdu script.

interface Leaf {
  path: string;
  value: string;
}

/** Every string reachable from a strings object, calling functions with sample arguments. */
function leaves(node: unknown, path = ''): Leaf[] {
  if (typeof node === 'string') return [{ path, value: node }];
  if (typeof node === 'function') {
    const args = Array.from({ length: node.length }, () => '2');
    return leaves((node as (...a: unknown[]) => unknown)(...args), `${path}()`);
  }
  if (Array.isArray(node)) return node.flatMap((item, i) => leaves(item, `${path}[${String(i)}]`));
  if (typeof node === 'object' && node !== null) {
    return Object.entries(node).flatMap(([key, value]) =>
      leaves(value, path ? `${path}.${key}` : key),
    );
  }
  throw new Error(`Unexpected value at ${path}`);
}

const urduLetters = /[؀-ۿ]/;
// System dialog buttons the player sees in the phone's own language (usually English in Pakistan), and dates and
// labels made only of the words passed in.
const latinInUrdu = new Set([
  'record.allowAlwaysIos',
  'record.allowAlwaysAndroid',
  'dates.otherYear()',
  'dates.thisYearDay()',
  'feed.typeAndDay()',
]);

describe('strings', () => {
  const enLeaves = leaves(en);
  const urLeaves = leaves(ur);

  it('has the same shape in both languages, lists included', () => {
    expect(urLeaves.map((l) => l.path)).toEqual(enLeaves.map((l) => l.path));
  });

  it('has no empty strings', () => {
    for (const { path, value } of [...enLeaves, ...urLeaves]) {
      expect(value.trim(), path).not.toBe('');
    }
  });

  it('writes Urdu in Urdu script (except system button names)', () => {
    for (const { path, value } of urLeaves) {
      if (latinInUrdu.has(path)) continue;
      expect(value, path).toMatch(urduLetters);
    }
  });

  it('keeps the brand and digits Western in Urdu', () => {
    expect(ur.appName).toBe('قبضہ');
    expect(ur.privacy.full(5)).toContain('5');
    expect(ur.tour.progress(2, 6)).toMatch(/2.*|.*6/);
    expect(ur.tour.progress(2, 6)).not.toMatch(/[۰-۹٠-٩]/);
  });

  it('has a tour card for each tour entry, 5–7 of them', () => {
    const count = Object.keys(en.tour.cards).length;
    expect(count).toBeGreaterThanOrEqual(5);
    expect(count).toBeLessThanOrEqual(7);
  });
});
