import type { SymbolViewProps } from 'expo-symbols';
import { z } from 'zod';

import type { Strings } from '@/i18n/strings/en';

// The game tour: one card per rule a new player needs, in this order. Words live in the strings (`tour.cards`).

export type TourCardId = keyof Strings['tour']['cards'];

export const tourCards: readonly { id: TourCardId; icon: SymbolViewProps['name'] }[] = [
  { id: 'trail', icon: { ios: 'figure.walk', android: 'directions_walk' } },
  { id: 'loops', icon: { ios: 'lasso', android: 'gesture' } },
  { id: 'recent', icon: { ios: 'clock.arrow.circlepath', android: 'history' } },
  { id: 'zones', icon: { ios: 'house.circle', android: 'home_pin' } },
  { id: 'chip', icon: { ios: 'square.fill.on.square', android: 'square_foot' } },
  { id: 'safety', icon: { ios: 'eye', android: 'visibility' } },
];

/** AsyncStorage key: the tour has been shown on this phone (it opens once, by itself, on the first map visit). */
export const tourSeenKey = 'qabza.tourSeen';
export const tourSeenSchema = z.boolean();

/** Where a step change leads: clamped to the deck; past the last card means done. */
export function nextStep(step: number, delta: 1 | -1): number | 'done' {
  const next = step + delta;
  if (next >= tourCards.length) return 'done';
  return Math.max(0, next);
}
