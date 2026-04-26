import { en } from './en';
import type { I18nKey } from './en';

const strings: Record<string, Record<string, string>> = { en };

let currentLang = 'en';

export function setLanguage(lang: string): void {
  if (strings[lang]) currentLang = lang;
}

export function t(key: I18nKey): string {
  return strings[currentLang]?.[key] ?? strings['en'][key] ?? key;
}
