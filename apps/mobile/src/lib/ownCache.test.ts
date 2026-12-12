import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const store = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (key: string) => Promise.resolve(store.get(key) ?? null),
    removeItem: (key: string) => {
      store.delete(key);
      return Promise.resolve();
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    },
    multiRemove: (keys: string[]) => {
      for (const key of keys) store.delete(key);
      return Promise.resolve();
    },
  },
}));

import { clearOwnCache, clearOwnCaches, readOwnCache, writeOwnCache } from './ownCache';

const schema = z.object({ name: z.string() });

describe('own cache', () => {
  beforeEach(() => {
    store.clear();
  });

  it('gives the cached value back to the same player only', async () => {
    await writeOwnCache('profile', 'u1', { name: 'Ali' });
    expect(await readOwnCache('profile', 'u1', schema)).toEqual({ name: 'Ali' });
    expect(await readOwnCache('profile', 'u2', schema)).toBeNull();
  });

  it('gives null for a malformed entry', async () => {
    await writeOwnCache('profile', 'u1', { name: 3 });
    expect(await readOwnCache('profile', 'u1', schema)).toBeNull();
  });

  it('forgets everything on sign out', async () => {
    await writeOwnCache('profile', 'u1', { name: 'Ali' });
    await writeOwnCache('activities', 'u1', []);
    await clearOwnCaches();
    expect(store.size).toBe(0);
  });

  it('drops one copy and keeps the rest', async () => {
    await writeOwnCache('territory', 'u1', { name: 'shape' });
    await writeOwnCache('profile', 'u1', { name: 'Ali' });
    await clearOwnCache('territory');
    expect(await readOwnCache('territory', 'u1', schema)).toBeNull();
    expect(await readOwnCache('profile', 'u1', schema)).toEqual({ name: 'Ali' });
  });
});
