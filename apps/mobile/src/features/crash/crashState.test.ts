import { describe, expect, it, vi } from 'vitest';

vi.mock('react', () => ({ useSyncExternalStore: vi.fn() }));

import { crashHandler } from './crashState';

describe('crashHandler', () => {
  it('passes errors that are not fatal on to the previous handler', () => {
    const previous = vi.fn();
    const report = vi.fn();
    const error = new Error('soft');
    crashHandler(previous, report)(error, false);
    expect(previous).toHaveBeenCalledWith(error, false);
    expect(report).not.toHaveBeenCalled();
  });

  it('reports a fatal error and keeps it from the default handler', () => {
    const previous = vi.fn();
    const report = vi.fn();
    const error = new Error('fatal');
    crashHandler(previous, report)(error, true);
    expect(report).toHaveBeenCalledWith(error);
    expect(previous).not.toHaveBeenCalled();
  });
});
