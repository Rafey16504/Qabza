import type { Strings } from '@/i18n';

/** A version's notes live in en.ts under `appVersion.notes`, keyed by the version. */
export type ReleaseVersion = keyof Strings['appVersion']['notes'];

export interface Release {
  version: ReleaseVersion;
  /** The day its first build went out, `YYYY-MM-DD`. */
  date: string;
}

/**
 * Every version players have had, newest first. EAS Updates fold into their version: an update adds its lines to the
 * running version's notes instead of a new entry (owner, 2026-12-12). The newest entry is always `app.config.ts`'s
 * version (releases.test.ts).
 */
export const releases: readonly Release[] = [
  { version: '0.10.0', date: '2026-12-12' },
  { version: '0.9.1', date: '2026-12-12' },
  { version: '0.9.0', date: '2026-12-11' },
  { version: '0.8.0', date: '2026-12-11' },
];

/** `2026-12-12` → its parts, so the day never moves with the phone's time zone. */
export function releaseDay(date: string): { day: number; monthIndex: number; year: number } {
  const [year = 0, month = 1, day = 0] = date.split('-').map(Number);
  return { day, monthIndex: month - 1, year };
}
