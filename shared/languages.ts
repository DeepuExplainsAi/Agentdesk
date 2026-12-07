export const languageNames = {
  en: 'English',
  hi: 'हिन्दी',
  es: 'Español',
  de: 'Deutsch',
  fr: 'Français',
  pt: 'Português',
  it: 'Italiano',
  ru: 'Русский',
  ar: 'العربية',
  ja: '日本語',
  ko: '한국어',
  zh: '中文',
} as const;
export type LanguageCode = keyof typeof languageNames;
export function supportedLanguage(value: unknown): value is LanguageCode {
  return typeof value === 'string' && Object.hasOwn(languageNames, value);
}
export function languageDirection(value: LanguageCode) {
  return value === 'ar' ? 'rtl' : 'ltr';
}
/** Only UI-language preference is persisted. Never translates user text, names or protocol values. */
export function persistLanguage(
  value: unknown,
  storage: { setItem: (key: string, value: string) => void },
  root: { lang: string; dir: string },
) {
  if (!supportedLanguage(value)) throw new Error('Unsupported language');
  storage.setItem('agentdesk:language', value);
  root.lang = value;
  root.dir = languageDirection(value);
  return value;
}
