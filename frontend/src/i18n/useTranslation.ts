import { translate, type TranslationKey } from ".";
import { useLanguage } from "./LanguageContext"; 

export function useTranslation() {
  const { language } = useLanguage();
  return {
    t: (key: TranslationKey, values?: Record<string, string | number>) =>
      translate(language, key).replace(/\{(\w+)\}/g, (match, name: string) =>
        String(values?.[name] ?? match),
      ),
    language,
  };
}
