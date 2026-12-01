import { createContext, use } from 'react';

import { stringsFor, type Language } from './language';
import type { Strings } from './strings/en';

export interface I18nState {
  language: Language;
  strings: Strings;
  /** Saves the pick; when the layout direction changes the app reloads to mirror it. */
  setLanguage: (language: Language) => Promise<void>;
}

// English outside the provider (nothing renders there today), so a stray caller never crashes.
export const I18nContext = createContext<I18nState>({
  language: 'en',
  strings: stringsFor.en,
  setLanguage: () => Promise.resolve(),
});

/** The current language's strings: `const t = useStrings()`, then `t.map.zoomIn`. */
export function useStrings(): Strings {
  return use(I18nContext).strings;
}

export function useLanguage(): Pick<I18nState, 'language' | 'setLanguage'> {
  const { language, setLanguage } = use(I18nContext);
  return { language, setLanguage };
}
