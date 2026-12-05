import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { GlassCard } from "../components/ui/GlassCard";
import { usePageTitle } from "../components/ui/usePageTitle";
import { createSite, deleteSite, getSites, type SiteSummary } from "../services/siteService";
import { useTranslation } from "../i18n/useTranslation";
import { clearAuthToken } from "../api/authToken";
import { hasHttpStatus } from "../api/client";

export function DashboardPage() {
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  usePageTitle(t("dashboard.title"));

  const [sites, setSites] = useState<SiteSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [invalidName, setInvalidName] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState(false);
  const [confirmSite, setConfirmSite] = useState<SiteSummary | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const [status, setStatus] = useState("");

  const formToggle = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const siteLinks = useRef(new Map<string, HTMLAnchorElement>());
  const pendingLinkFocus = useRef<string | null>(null);

  const handleUnauthorized = useCallback((error: unknown) => {
    if (!hasHttpStatus(error, 401)) return;
    clearAuthToken();
    navigate("/login");
  }, [navigate]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getSites(signal)
      .then((result) => { if (!signal.aborted) setSites(result); })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setLoadError(true);
        handleUnauthorized(error);
      })
      .finally(() => { if (!signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, [handleUnauthorized]);

  useEffect(() => {
    if (showForm) nameInput.current?.focus();
  }, [showForm]);

  useEffect(() => {
    if (!pendingLinkFocus.current) return;
    siteLinks.current.get(pendingLinkFocus.current)?.focus();
    pendingLinkFocus.current = null;
  }, [sites]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (isCreating) return;
    setCreateError(false);
    if (!name.trim()) {
      setInvalidName(true);
      nameInput.current?.focus();
      return;
    }

    setIsCreating(true);
    setStatus("");
    try {
      const created = await createSite({ name: name.trim() });
      pendingLinkFocus.current = created.id;
      setSites((previous) => [created, ...previous]);
      setName("");
      setShowForm(false);
      setStatus(t("dashboard.created", { name: created.name }));
    } catch (error) {
      setCreateError(true);
      handleUnauthorized(error);
    } finally {
      setIsCreating(false);
    }
  }

  async function handleDelete(site: SiteSummary) {
    setDeletingId(site.id);
    setDeleteError(false);
    setStatus("");
    try {
      await deleteSite(site.id);
      const index = sites.findIndex((entry) => entry.id === site.id);
      const next = sites[index + 1] ?? sites[index - 1];
      if (next) pendingLinkFocus.current = next.id;
      else formToggle.current?.focus();
      setSites((previous) => previous.filter((entry) => entry.id !== site.id));
      setStatus(t("dashboard.deleted", { name: site.name }));
    } catch (error) {
      setDeleteError(true);
      handleUnauthorized(error);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">{t("dashboard.title")}</h1>
          <p className="text-sm text-white/70">{t("dashboard.subtitle")}</p>
        </div>
        <button
          type="button"
          ref={formToggle}
          aria-expanded={showForm}
          aria-controls="create-site"
          onClick={() => setShowForm(!showForm)}
          className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-white/90"
        >
          {t(showForm ? "dashboard.toggleFormClose" : "dashboard.toggleFormOpen")}
        </button>
      </div>

      <div id="create-site" hidden={!showForm}>
        <GlassCard hoverEffect={false} className="p-6">
          <form className="space-y-4" onSubmit={handleCreate} noValidate>
            <div className="space-y-2">
              <label className="text-sm font-medium text-white" htmlFor="site-name">{t("dashboard.siteNameLabel")}</label>
              <input
                ref={nameInput}
                id="site-name"
                name="site-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setInvalidName(false);
                }}
                placeholder={t("dashboard.siteNamePlaceholder")}
                className="w-full rounded-xl border bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/70"
                required
                maxLength={200}
                aria-invalid={invalidName}
                aria-describedby={invalidName ? "site-name-error site-name-hint" : "site-name-hint"}
              />
              {invalidName && <p id="site-name-error" role="alert" className="text-sm text-red-200">{t("dashboard.nameError")}</p>}
              <p id="site-name-hint" className="text-xs text-white/70">{t("dashboard.createNote")}</p>
            </div>
            {createError && <p role="alert" className="text-sm text-red-200">{t("dashboard.createError")}</p>}
            <button type="submit" aria-disabled={isCreating} className="rounded-full bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600">
              {t(isCreating ? "dashboard.creating" : "dashboard.createSubmit")}
            </button>
          </form>
        </GlassCard>
      </div>

      <p role="status" className="sr-only">
        {isLoading ? t("dashboard.loading") : isCreating ? t("dashboard.creating") : deletingId ? t("dashboard.deleting") : status}
      </p>
      {deleteError && <p role="alert" className="rounded-xl border border-red-400/50 p-3 text-red-200">{t("dashboard.deleteError")}</p>}

      {isLoading ? (
        <p aria-hidden="true" className="text-white/70">{t("dashboard.loading")}</p>
      ) : loadError ? (
        <p role="alert" className="rounded-xl border border-red-400/50 p-3 text-red-200">{t("dashboard.error")}</p>
      ) : sites.length === 0 ? (
        <GlassCard className="p-6 text-center text-white/80">
          <h2 className="text-lg font-semibold text-white">{t("dashboard.emptyTitle")}</h2>
          <p className="mt-2 text-sm">{t("dashboard.emptySubtitle")}</p>
        </GlassCard>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sites.map((site) => (
            <li key={site.id} className="min-w-0">
              <GlassCard className="h-full p-5">
                <h2 className="break-words text-lg font-semibold text-white">
                  <Link
                    to={`/sites/${site.id}/editor`}
                    className="underline underline-offset-4"
                    ref={(link) => {
                      if (link) siteLinks.current.set(site.id, link);
                      else siteLinks.current.delete(site.id);
                    }}
                  >
                    {site.name}
                  </Link>
                </h2>
                <p className="mt-2 text-sm text-white/70">
                  {t("dashboard.updatedPrefix")}{" "}
                  <time dateTime={site.updatedAt}>
                    {new Date(site.updatedAt).toLocaleDateString(language, { day: "numeric", month: "short", year: "numeric" })}
                  </time>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${site.isPublished ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200" : "border-amber-400/50 bg-amber-500/15 text-amber-200"}`}>
                    {t(site.isPublished ? "dashboard.statusPublished" : "dashboard.statusDraft")}
                  </span>
                  <button
                    type="button"
                    onClick={() => { if (!deletingId) setConfirmSite(site); }}
                    aria-disabled={Boolean(deletingId)}
                    aria-label={t("dashboard.deleteNamed", { name: site.name })}
                    className="rounded-full border border-white/50 px-3 py-1.5 text-xs font-semibold hover:bg-white/10"
                  >
                    {t("dashboard.delete")}
                  </button>
                </div>
              </GlassCard>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(confirmSite)}
        title={t("dashboard.delete")}
        description={t("dashboard.deleteConfirm")}
        onClose={(confirmed) => {
          if (confirmed && confirmSite) void handleDelete(confirmSite);
          setConfirmSite(null);
        }}
      />
    </div>
  );
}
