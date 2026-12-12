import { z } from 'zod';

import type { Strings } from '@/i18n';

/** Which JavaScript this phone launched: a dev server's, the build's own, or an EAS Update. */
export type Bundle =
  { kind: 'development' } | { kind: 'asInstalled' } | { kind: 'update'; shortId: string };

/** The length of the ids in the owner's notes ("EAS Update 226c1787"). */
const shortIdLength = 8;

// EAS manifests name the update group (one id for both platforms, the one `eas update` prints) in `metadata`.
const easMetadata = z.object({ updateGroup: z.string().min(shortIdLength) });

export interface UpdatesState {
  isEnabled: boolean;
  isEmbeddedLaunch: boolean;
  updateId: string | null;
  metadata: unknown;
}

export function describeBundle(state: UpdatesState): Bundle {
  if (!state.isEnabled) return { kind: 'development' };
  if (state.isEmbeddedLaunch || state.updateId === null) return { kind: 'asInstalled' };
  const group = easMetadata.safeParse(state.metadata);
  const id = group.success ? group.data.updateGroup : state.updateId;
  return { kind: 'update', shortId: id.slice(0, shortIdLength) };
}

export function bundleLabel(bundle: Bundle, t: Strings['appVersion']): string {
  if (bundle.kind === 'update') return t.update(bundle.shortId);
  return bundle.kind === 'asInstalled' ? t.asInstalled : t.development;
}
