import { beforeEach, describe, expect, it, vi } from 'vitest';

const { hasServices, enable } = vi.hoisted(() => ({ hasServices: vi.fn(), enable: vi.fn() }));
vi.mock('expo-location', () => ({
  hasServicesEnabledAsync: hasServices,
  enableNetworkProviderAsync: enable,
}));
vi.mock('react-native', () => ({ AppState: {}, Linking: { openSettings: vi.fn() } }));

import { ensureLocationServices } from './locationServices';

describe('ensureLocationServices (Android)', () => {
  beforeEach(() => {
    vi.stubEnv('EXPO_OS', 'android');
    vi.useFakeTimers();
    hasServices.mockReset();
    enable.mockReset();
  });

  /** Runs the request, letting any waiting pass. */
  async function ensure() {
    const result = ensureLocationServices();
    await vi.runAllTimersAsync();
    return result;
  }

  it('asks nothing when Location is on', async () => {
    hasServices.mockResolvedValue(true);
    expect(await ensure()).toBe(true);
    expect(enable).not.toHaveBeenCalled();
  });

  it('a yes counts although the phone reports the switch on a moment later (S22)', async () => {
    const answers = [false, false, false, true];
    hasServices.mockImplementation(() => Promise.resolve(answers.shift() ?? true));
    enable.mockResolvedValue(undefined);
    expect(await ensure()).toBe(true);
  });

  it('a no is a no, at once', async () => {
    hasServices.mockResolvedValue(false);
    enable.mockRejectedValue(new Error('no'));
    expect(await ensure()).toBe(false);
    expect(hasServices).toHaveBeenCalledTimes(2);
  });

  it('gives up when the switch never comes on', async () => {
    hasServices.mockResolvedValue(false);
    enable.mockResolvedValue(undefined);
    expect(await ensure()).toBe(false);
  });
});
