import { describe, expect, it } from 'vitest';

import {
  currentStrings,
  deviceLanguage,
  directionReloadGuardMs,
  isRtl,
  needsDirectionReload,
  offeredLanguage,
  offeredLanguages,
  setCurrentLanguage,
} from './language';
import { en } from './strings/en';
import { ur } from './strings/ur';

describe('offeredLanguage', () => {
  it('keeps an offered language and turns a paused one into English', () => {
    expect(offeredLanguages).toContain('en');
    expect(offeredLanguage('en')).toBe('en');
    expect(offeredLanguage('ur')).toBe(offeredLanguages.includes('ur') ? 'ur' : 'en');
  });
});

describe('deviceLanguage', () => {
  it('picks the first device language Qabza speaks', () => {
    expect(deviceLanguage([{ languageCode: 'ur' }, { languageCode: 'en' }])).toBe('ur');
    expect(deviceLanguage([{ languageCode: 'pa' }, { languageCode: 'ur' }])).toBe('ur');
    expect(deviceLanguage([{ languageCode: 'en' }])).toBe('en');
  });

  it('falls back to English', () => {
    expect(deviceLanguage([{ languageCode: 'ar' }, { languageCode: null }])).toBe('en');
    expect(deviceLanguage([])).toBe('en');
  });
});

describe('needsDirectionReload', () => {
  const now = 1_000_000;

  it('reloads only when the layout direction is wrong for the language', () => {
    expect(isRtl('ur')).toBe(true);
    expect(needsDirectionReload('ur', false, null, now)).toBe(true);
    expect(needsDirectionReload('en', true, null, now)).toBe(true);
    expect(needsDirectionReload('ur', true, null, now)).toBe(false);
    expect(needsDirectionReload('en', false, null, now)).toBe(false);
  });

  it('never reloads twice in quick succession (no loop if the platform ignores forceRTL)', () => {
    expect(needsDirectionReload('ur', false, now - 1000, now)).toBe(false);
    expect(needsDirectionReload('ur', false, now - directionReloadGuardMs - 1, now)).toBe(true);
  });
});

describe('currentStrings', () => {
  it('follows the language set for plain modules', () => {
    setCurrentLanguage('ur');
    expect(currentStrings()).toBe(ur);
    setCurrentLanguage('en');
    expect(currentStrings()).toBe(en);
  });
});
