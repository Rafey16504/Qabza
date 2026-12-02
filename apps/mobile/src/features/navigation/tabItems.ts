import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import type { Strings } from '@/i18n';

/** The three tabs, in bar order. Both bars (native on iOS, floating on Android) read this list. */
export const tabNames = ['profile', 'index', 'social'] as const;
export type TabName = (typeof tabNames)[number];

interface TabItem {
  label: (t: Strings) => string;
  /** SF Symbols (outline, filled when selected) for iOS; a Material Symbol for Android. */
  sf: SFSymbol;
  sfSelected: SFSymbol;
  md: AndroidSymbol;
}

export const tabItems: Record<TabName, TabItem> = {
  profile: {
    label: (t) => t.tabs.me,
    sf: 'person.crop.circle',
    sfSelected: 'person.crop.circle.fill',
    md: 'account_circle',
  },
  index: { label: (t) => t.tabs.capture, sf: 'map', sfSelected: 'map.fill', md: 'map' },
  social: { label: (t) => t.tabs.social, sf: 'person.2', sfSelected: 'person.2.fill', md: 'group' },
};

export function isTabName(name: string): name is TabName {
  return (tabNames as readonly string[]).includes(name);
}
