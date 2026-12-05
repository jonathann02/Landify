import { useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Menu } from "lucide-react";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { useTranslation } from "../../i18n/useTranslation";

const navLinks = [
  { key: "landing.navHowItWorks", href: "#how-it-works" },
  { key: "landing.navTemplates", href: "#templates" },
  { key: "landing.navUseCases", href: "#use-cases" },
] as const;

export function Navbar() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const linksId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header className="px-4 py-4 sm:px-6">
      <nav
        aria-label={t("nav.primary")}
        className="glass mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 rounded-3xl bg-black/40 px-4 py-3 lg:rounded-full lg:px-6"
        onKeyDown={(event) => {
          if (open && event.key === "Escape" && menuButton.current?.getClientRects().length) {
            setOpen(false);
            menuButton.current.focus();
          }
        }}
      >
        <Link to="/" className="text-2xl font-bold tracking-tighter">
          Landify<span aria-hidden="true" className="text-indigo-400">.</span>
        </Link>
        <button
          type="button"
          ref={menuButton}
          aria-expanded={open}
          aria-controls={linksId}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 px-3 text-sm lg:hidden"
          onClick={() => setOpen(!open)}
        >
          <Menu aria-hidden="true" size={18} />
          {t("nav.menu")}
        </button>
        <div id={linksId} className={`${open ? "flex" : "hidden"} w-full flex-col items-start gap-3 lg:flex lg:w-auto lg:flex-row lg:flex-wrap lg:items-center lg:gap-4`}>
          {navLinks.map((link) => (
            <a key={link.key} href={link.href} onClick={() => setOpen(false)} className="inline-flex min-h-8 items-center text-sm font-medium text-white/80 hover:text-white">
              {t(link.key)}
            </a>
          ))}
          <LanguageSwitcher />
          <Link to="/login" className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-white/90">
            {t("nav.login")}
          </Link>
          <Link to="/register" className="rounded-full border border-white/50 px-5 py-2 text-sm font-semibold text-white hover:bg-white/10">
            {t("nav.getStarted")}
          </Link>
        </div>
      </nav>
    </header>
  );
}
