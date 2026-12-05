import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { GlassCard } from "../components/ui/GlassCard";
import { usePageTitle } from "../components/ui/usePageTitle";
import { SectionRenderer } from "../components/SectionRenderer";
import { useTranslation } from "../i18n/useTranslation";
import { getPublicSiteBySlug, type SiteWithSections } from "../services/siteService";

export function PublicSitePage() {
  const { slug } = useParams<{ slug: string }>();
  return <PublishedSite key={slug} slug={slug} />;
}

function PublishedSite({ slug }: { slug: string | undefined }) {
  const { t } = useTranslation();
  const [site, setSite] = useState<SiteWithSections | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(slug));
  const [error, setError] = useState(!slug);
  usePageTitle(site?.name || t(error ? "public.error" : "public.loading"));

  useEffect(() => {
    let active = true;
    if (!slug) return;
    getPublicSiteBySlug(slug)
      .then((result) => { if (active) setSite(result); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [slug]);

  const sections = [...(site?.sections ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="min-h-screen px-4 py-10 text-white">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-6">
        <p role="status" className={isLoading ? "text-white/80" : "sr-only"}>
          {isLoading ? t("public.loading") : ""}
        </p>
        {error && <h1 className="text-2xl font-semibold"><span role="alert">{t("public.error")}</span></h1>}
        {site && (
          <>
            <h1 className="break-words text-center text-3xl font-bold text-white">{site.name}</h1>
            {sections.map((section) => (
              <div id={`section-${section.id}`} tabIndex={-1} key={section.id}>
                <SectionRenderer section={section} />
              </div>
            ))}
          </>
        )}
      </main>
      {site && (
        <footer className="mx-auto mt-8 max-w-6xl">
          <GlassCard hoverEffect={false} className="p-4 text-center text-sm text-white/80">{t("public.poweredBy")}</GlassCard>
        </footer>
      )}
    </div>
  );
}
