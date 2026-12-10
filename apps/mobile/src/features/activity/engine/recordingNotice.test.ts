import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ show: vi.fn(), update: vi.fn(), hide: vi.fn() }));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => native }));
vi.mock('@/lib/logCode', () => ({ logCode: vi.fn() }));
vi.stubEnv('EXPO_OS', 'android');

const { hideRecordingNotice, showRecordingNotice, updateRecordingNotice } =
  await import('./recordingNotice');

const base = {
  taskName: 'task',
  title: 'Qabza is recording',
  body: 'Your route is being recorded.',
  channelName: 'Recording',
  color: '#ff00aa',
  deepLink: 'qabza://record',
};
const stats = { title: 'Recording run', body: '3.42 km', chronometerStartMs: 1000 };

describe('recording notice stats', () => {
  beforeEach(() => {
    hideRecordingNotice();
    vi.clearAllMocks();
  });

  it('re-words the shown notice with the stats and the chronometer', () => {
    showRecordingNotice(base);
    updateRecordingNotice(stats);
    expect(native.update).toHaveBeenCalledWith({
      ...base,
      title: stats.title,
      body: stats.body,
      chronometerStartMs: '1000',
    });
  });

  it('keeps stats that arrive before the service shows its notice', () => {
    updateRecordingNotice(stats);
    expect(native.update).not.toHaveBeenCalled();
    showRecordingNotice(base);
    expect(native.show).toHaveBeenCalledWith(expect.objectContaining({ title: stats.title }));
  });

  it('forgets the stats once recording stops', () => {
    updateRecordingNotice(stats);
    hideRecordingNotice();
    showRecordingNotice(base);
    expect(native.show).toHaveBeenCalledWith(base);
  });
});
