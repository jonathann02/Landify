import { en } from "./en";
import { sv } from "./sv";

export type TranslationKey = keyof typeof en;

const translations = { en, sv };
export type Language = keyof typeof translations;

export function translate(lang: Language, key: TranslationKey): string {
  return translations[lang][key];
}

