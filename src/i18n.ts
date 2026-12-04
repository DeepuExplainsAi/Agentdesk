import { createSignal } from 'solid-js';
import en from './locales/en.json';
import hi from './locales/hi.json';
import es from './locales/es.json';
import de from './locales/de.json';
export const catalogs = { en, hi, es, de };
export type Language = keyof typeof catalogs;
const stored =
  typeof localStorage === 'undefined' ? 'en' : localStorage.getItem('agentdesk:language') || 'en';
export const [language, setLanguageSignal] = createSignal<Language>(
  stored in catalogs ? (stored as Language) : 'en',
);
export function setLanguage(value: Language) {
  setLanguageSignal(value);
  localStorage.setItem('agentdesk:language', value);
  document.documentElement.lang = value;
  document.documentElement.dir = 'ltr';
}
export function t(key: string, values: Record<string, string | number> = {}) {
  const row = catalogs[language()] as Record<string, string>;
  return (row[key] || (en as Record<string, string>)[key] || key).replace(/\{(\w+)\}/g, (_, id) =>
    String(values[id] ?? ''),
  );
}
export function plural(count: number, forms: Partial<Record<Intl.LDMLPluralRule, string>>) {
  return forms[new Intl.PluralRules(language()).select(count)] || forms.other || '';
}
export const formatNumber = (n: number) => new Intl.NumberFormat(language()).format(n);
export const formatDate = (n: number) =>
  new Intl.DateTimeFormat(language(), { dateStyle: 'medium' }).format(n);
