// The i18n entry point for components: `const t = useStrings()`. Plain modules import from './language'.
export { I18nProvider } from './I18nProvider';
export { useLanguage, useStrings } from './i18nContext';
export { isRtl, languageNames, offeredLanguages, type Language } from './language';
export type { Strings, Units } from './strings/en';
export { issueMessage } from './validation';
