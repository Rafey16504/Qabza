import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import { nextStep, tourCards } from './tourCards';

describe('tourCards', () => {
  it('covers every card the strings describe, 5–7 in all', () => {
    expect(tourCards.map((c) => c.id).sort()).toEqual(Object.keys(en.tour.cards).sort());
    expect(tourCards.length).toBeGreaterThanOrEqual(5);
    expect(tourCards.length).toBeLessThanOrEqual(7);
  });

  it('teaches the rules in order: trail, loops, most recent claim, privacy, area chip', () => {
    expect(tourCards.slice(0, 5).map((c) => c.id)).toEqual([
      'trail',
      'loops',
      'recent',
      'zones',
      'chip',
    ]);
  });
});

describe('nextStep', () => {
  it('moves within the deck and finishes after the last card', () => {
    expect(nextStep(0, 1)).toBe(1);
    expect(nextStep(0, -1)).toBe(0);
    expect(nextStep(tourCards.length - 1, 1)).toBe('done');
  });
});
