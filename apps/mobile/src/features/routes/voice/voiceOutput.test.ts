import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ speak: vi.fn(), stop: vi.fn() }));
const logCode = vi.hoisted(() => vi.fn());
vi.mock('expo', () => ({ requireOptionalNativeModule: () => native }));
vi.mock('expo-haptics', () => ({
  impactAsync: () => Promise.resolve(),
  ImpactFeedbackStyle: { Heavy: 'heavy' },
}));
vi.mock('@/lib/logCode', () => ({ logCode }));

const { speakDirection, stopDirections } = await import('./voiceOutput');

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('voice output (B10: never silent without a trace)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs nothing when iOS speaks with its audio session set', async () => {
    native.speak.mockResolvedValue('ok');
    speakDirection('Turn left');
    await settle();
    expect(native.speak).toHaveBeenCalledWith('Turn left');
    expect(logCode).not.toHaveBeenCalled();
  });

  it("logs the session's failure code that iOS reports", async () => {
    native.speak.mockResolvedValue('session-560557684');
    speakDirection('Turn left');
    await settle();
    expect(logCode).toHaveBeenCalledWith('Voice audio session', { code: 'session-560557684' });
  });

  it('accepts Android returning nothing', async () => {
    native.speak.mockReturnValue(undefined);
    speakDirection('Turn left');
    stopDirections();
    await settle();
    expect(logCode).not.toHaveBeenCalled();
  });

  it('logs a native rejection instead of throwing', async () => {
    native.speak.mockRejectedValue(Object.assign(new Error('x'), { code: 'ERR' }));
    speakDirection('Turn left');
    await settle();
    expect(logCode).toHaveBeenCalledWith('Voice direction failed', expect.anything());
  });
});
