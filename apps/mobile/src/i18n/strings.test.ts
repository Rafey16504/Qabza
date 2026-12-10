import { describe, expect, it } from 'vitest';

import { en } from './strings/en';

// What types can't check: that every string (and every sentence a function builds) is non-empty.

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

describe('strings', () => {
  const enLeaves = leaves(en);

  it('has no empty strings', () => {
    for (const { path, value } of enLeaves) {
      expect(value.trim(), path).not.toBe('');
    }
  });

  it('has a tour card for each tour entry, 5–7 of them', () => {
    const count = Object.keys(en.tour.cards).length;
    expect(count).toBeGreaterThanOrEqual(5);
    expect(count).toBeLessThanOrEqual(7);
  });
});
