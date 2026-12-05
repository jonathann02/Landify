import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { GlassCard } from "../components/ui/GlassCard";
import { usePageTitle } from "../components/ui/usePageTitle";
import { SectionRenderer } from "../components/SectionRenderer";
import { useTranslation } from "../i18n/useTranslation";
import { getPublicSiteBySlug, type PublishedSite as PublishedContent } from "../services/siteService";

export function PublicSitePage() {
  const { slug } = useParams<{ slug: string }>();
  return <PublishedSite key={slug} slug={slug} />;
}

function PublishedSite({ slug }: { slug: string | undefined }) {
  const { t } = useTranslation();
  const [site, setSite] = useState<PublishedContent | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(slug));
  const [error, setError] = useState(!slug);
  usePageTitle(site?.name || t(error ? "public.error" : "public.loading"));

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    const { signal } = controller;
    getPublicSiteBySlug(slug, signal)
      .then((result) => { if (!signal.aborted) setSite(result); })
      .catch(() => { if (!signal.aborted) setError(true); })
      .finally(() => { if (!signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, [slug]);

  const sections = site?.sections ?? [];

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
