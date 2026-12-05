import type { Section } from "../services/sectionService";
import { useTranslation } from "../i18n/useTranslation";
import { getSectionLink } from "../sections/sectionLink";
import { sectionLabel, type CtaContent, type FeaturesContent, type HeroContent } from "../sections/sectionTypes";

export function SectionRenderer({ section, preview = false }: { section: Section; preview?: boolean }) {
  const { t } = useTranslation();
  const content = section.content?.content;
  const labelKey = sectionLabel(section.type);
  const label = t(labelKey);
  const Heading = preview ? "p" : "h2";
  const FeatureHeading = preview ? "p" : "h3";
  const wrapper = "min-w-0 break-words rounded-3xl border border-white/20 px-4 py-8 shadow-lg sm:px-8";

  if (!content || labelKey === "section.unsupported") {
    return <p className="break-words text-white/80">{t("section.unsupported")}</p>;
  }

  if (section.type === "features") {
    const { heading, subheading, items } = content as FeaturesContent;
    const visibleItems = (items ?? []).filter((item) => item.title?.trim() || item.description?.trim());
    return (
      <section className={`${wrapper} bg-white/5`}>
        <div className="mb-6 space-y-2 text-center">
          <Heading className="text-2xl font-bold text-white sm:text-3xl">{heading?.trim() || label}</Heading>
          {subheading?.trim() && <p className="text-white/80">{subheading}</p>}
        </div>
        {visibleItems.length > 0 && (
          <ul className={`grid gap-4 ${preview ? "xl:grid-cols-2" : "md:grid-cols-3"}`}>
            {visibleItems.map((item, index) => (
              <li key={index} className="min-w-0 rounded-2xl border border-white/20 bg-white/5 p-4 text-left">
                {item.title?.trim() && <FeatureHeading className="text-lg font-semibold text-white">{item.title}</FeatureHeading>}
                {item.description?.trim() && <p className="mt-1 text-sm text-white/80">{item.description}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  const { heading, subheading, ctaLabel, ctaUrl } = content as HeroContent | CtaContent;
  const hero = section.type === "hero";
  const href = getSectionLink(ctaUrl);
  const linkClass = "mt-5 inline-block max-w-full rounded-full bg-white px-5 py-3 text-center text-sm font-semibold text-indigo-800";

  return (
    <section className={`${wrapper} ${hero ? "bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950" : "bg-indigo-950/60 text-center"}`}>
      <Heading className={`font-bold text-white ${hero ? "text-3xl sm:text-5xl" : "text-2xl sm:text-3xl"}`}>{heading?.trim() || label}</Heading>
      {subheading?.trim() && <p className="mt-3 text-white/90">{subheading}</p>}
      {href && ctaLabel?.trim() && (
        preview
          ? <span className={linkClass}>{ctaLabel}</span>
          : <a href={href} className={`${linkClass} hover:bg-indigo-100`}>{ctaLabel}</a>
      )}
    </section>
  );
}
