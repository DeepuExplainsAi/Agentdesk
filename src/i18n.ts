import zh from './locales/zh.json';
import ko from './locales/ko.json';
import ja from './locales/ja.json';
import ar from './locales/ar.json';
import ru from './locales/ru.json';
import it from './locales/it.json';
import pt from './locales/pt.json';
import fr from './locales/fr.json';
import { languageNames, persistLanguage, supportedLanguage } from '../shared/languages';
export { languageNames };
import { createSignal } from 'solid-js';
import en from './locales/en.json';
import hi from './locales/hi.json';
import es from './locales/es.json';
import de from './locales/de.json';
export const catalogs = { en, hi, es, de, fr, pt, it, ru, ar, ja, ko, zh };
export type Language = keyof typeof catalogs;
const stored =
  typeof localStorage === 'undefined' ? 'en' : localStorage.getItem('agentdesk:language') || 'en';
export const [language, setLanguageSignal] = createSignal<Language>(
  supportedLanguage(stored) ? stored : 'en',
);
export function setLanguage(value: Language) {
  persistLanguage(value, localStorage, document.documentElement);
  setLanguageSignal(value);
}
export function t(key: string, values: Record<string, string | number> = {}) {
  const row = catalogs[language()] as Record<string, string>;
  const message = row[key];
  if (message === undefined)
    throw new Error('Missing localized message: ' + language() + ':' + key);
  return message.replace(/\{(\w+)\}/g, (_, id) => String(values[id] ?? ''));
}
export function plural(count: number, forms: Partial<Record<Intl.LDMLPluralRule, string>>) {
  return forms[new Intl.PluralRules(language()).select(count)] || forms.other || '';
}
export const formatNumber = (n: number) => new Intl.NumberFormat(language()).format(n);
export const formatDate = (n: number) =>
  new Intl.DateTimeFormat(language(), { dateStyle: 'medium' }).format(n);

const displayKeys = new Map(Object.entries(en).map(([key, value]) => [value.trim(), key]));
/** Only for authored UI registries, never user names, model IDs or submitted option values. */
export function label(english: string) {
  const key = displayKeys.get(english);
  if (!key) throw new Error('Unregistered display label: ' + english);
  return t(key);
}

/** Only generated rotation names are localized; user-authored thread names are unchanged. */
export function threadLabel(thread: { name: string; rotationSource?: string }) {
  const generated = thread.rotationSource && /^Context archive (\d+)$/.exec(thread.name);
  return generated ? t('r9ContextArchive', { number: generated[1] }) : thread.name;
}
