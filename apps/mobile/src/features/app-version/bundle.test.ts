import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import { bundleLabel, describeBundle } from './bundle';

const base = {
  isEnabled: true,
  isEmbeddedLaunch: false,
  updateId: 'aaaa1111-2222-3333',
  metadata: undefined,
};

describe('describeBundle', () => {
  it('is a development build when updates are off', () => {
    expect(describeBundle({ ...base, isEnabled: false })).toEqual({ kind: 'development' });
  });

  it("is as installed when the build's own bundle launched", () => {
    expect(describeBundle({ ...base, isEmbeddedLaunch: true })).toEqual({ kind: 'asInstalled' });
    expect(describeBundle({ ...base, updateId: null })).toEqual({ kind: 'asInstalled' });
  });

  it('names an update by its group id, the one `eas update` prints', () => {
    const metadata = { updateGroup: '226c1787-5b1e-4f1a-9c1d-000000000000', branchName: 'preview' };
    expect(describeBundle({ ...base, metadata })).toEqual({ kind: 'update', shortId: '226c1787' });
  });

  it('falls back to the update id when the manifest has no group', () => {
    expect(describeBundle({ ...base, metadata: { updateGroup: 42 } })).toEqual({
      kind: 'update',
      shortId: 'aaaa1111',
    });
  });
});

describe('bundleLabel', () => {
  it('says which bundle runs in words', () => {
    expect(bundleLabel({ kind: 'update', shortId: '226c1787' }, en.appVersion)).toBe(
      'Update 226c1787',
    );
    expect(bundleLabel({ kind: 'asInstalled' }, en.appVersion)).toBe(en.appVersion.asInstalled);
    expect(bundleLabel({ kind: 'development' }, en.appVersion)).toBe(en.appVersion.development);
  });
});
