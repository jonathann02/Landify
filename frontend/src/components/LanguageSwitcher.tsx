import { useLanguage } from "../i18n/LanguageContext";
import { useTranslation } from "../i18n/useTranslation";

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();
  const { t } = useTranslation();

  return (
    <div role="group" aria-label={t("nav.language")} className="flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-2 py-1 text-xs text-white backdrop-blur">
      <button
        type="button"
        lang="en"
        aria-pressed={language === "en"}
        onClick={() => setLanguage("en")}
        className={
          language === "en"
            ? "min-h-6 px-1 font-semibold text-white underline underline-offset-4"
            : "min-h-6 px-1 text-white/80 hover:text-white"
        }
      >
        English
      </button>
      <span aria-hidden="true" className="text-white/60">/</span>
      <button
        type="button"
        lang="sv"
        aria-pressed={language === "sv"}
        onClick={() => setLanguage("sv")}
        className={
          language === "sv"
            ? "min-h-6 px-1 font-semibold text-white underline underline-offset-4"
            : "min-h-6 px-1 text-white/80 hover:text-white"
        }
      >
        Svenska
      </button>
    </div>
  );
}
