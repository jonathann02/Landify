import { useCallback, type Dispatch } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { clearAuthToken } from "../api/authToken";
import { hasHttpStatus } from "../api/client";
import { usePageTitle } from "../components/ui/usePageTitle";
import { EditorWorkspace } from "../editor/EditorWorkspace";
import type { EditorAction, EditorDocument, EditorNotice } from "../editor/editorState";
import { useEditorDocument } from "../editor/useEditorDocument";
import { useEditorMutations } from "../editor/useEditorMutations";
import { useTranslation } from "../i18n/useTranslation";
import { sectionLabel } from "../sections/sectionTypes";

const pendingLabel = {
  create: "editor.creatingSection",
  save: "editor.saving",
  delete: "editor.deleting",
  reorder: "editor.reordering",
  publish: "editor.publishing",
} as const;

const errorLabel = {
  create: "editor.createError",
  save: "editor.saveError",
  delete: "editor.deleteError",
  reorder: "editor.reorderError",
  publish: "editor.publishError",
} as const;

function formatNotice(notice: EditorNotice, t: ReturnType<typeof useTranslation>["t"]): string {
  if (notice.kind === "published") return t("editor.published");
  const name = t(sectionLabel(notice.sectionType));
  switch (notice.kind) {
    case "created": return t("editor.added", { name, position: notice.position });
    case "moved": return t("editor.moved", { name, position: notice.position });
    case "saved": return t("editor.saved", { name });
    case "deleted": return t("editor.deleted", { name });
  }
}

export function SiteEditorPage() {
  const { siteId } = useParams<{ siteId: string }>();
  return <SiteEditor key={siteId} siteId={siteId} />;
}

function SiteEditor({ siteId }: { siteId: string | undefined }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const handleUnauthorized = useCallback((reason: unknown) => {
    if (!hasHttpStatus(reason, 401)) return;
    clearAuthToken();
    navigate("/login");
  }, [navigate]);

  const { state, dispatch } = useEditorDocument(siteId, handleUnauthorized);
  const site = state.phase === "ready" ? state.site : null;
  const activity = state.phase === "ready" ? state.activity : null;

  usePageTitle(site?.name ? `${site.name} – ${t("editor.title")}` : t("editor.title"));

  const status = siteId && state.phase === "loading" ? t("editor.loading")
    : activity?.status === "pending" ? t(pendingLabel[activity.mutation.kind])
    : activity?.status === "succeeded" ? formatNotice(activity.notice, t) : "";
  const error = !siteId ? "editor.invalidSite"
    : state.phase === "failed" ? "editor.loadError"
    : activity?.status === "failed" ? errorLabel[activity.kind] : null;

  return (
    <div className="space-y-6 py-6 lg:px-4">
      <h1 className="break-words text-2xl font-semibold text-white">{site?.name ?? t("editor.title")}</h1>
      <p role="status" className={status ? "text-sm text-white/90" : "sr-only"}>{status}</p>
      {error && (
        <p role="alert" className="rounded-xl border border-red-300/60 bg-red-900/30 p-3 text-red-100">{t(error)}</p>
      )}
      {state.phase === "ready" && <LoadedEditor document={state} dispatch={dispatch} onError={handleUnauthorized} />}
    </div>
  );
}

function LoadedEditor({ document, dispatch, onError }: {
  document: EditorDocument;
  dispatch: Dispatch<EditorAction>;
  onError: (reason: unknown) => void;
}) {
  const { t } = useTranslation();
  const mutations = useEditorMutations(document, dispatch, onError);
  const { site, activity } = document;
  const pending = activity.status === "pending" ? activity.mutation.kind : null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={mutations.publish}
          aria-disabled={pending !== null}
          aria-describedby="publish-hint"
          className="rounded-full border border-white/50 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
        >
          {t(pending === "publish" ? "editor.publishing" : "editor.publish")}
        </button>
        {site.slug && (
          <a
            href={`/s/${site.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 break-words py-2 text-sm text-indigo-200 underline underline-offset-4 hover:text-indigo-100"
          >
            {t("editor.viewLive")} ({t("editor.newTab")})
          </a>
        )}
        <p id="publish-hint" className="w-full text-sm text-white/80">{t("editor.publishHint")}</p>
      </div>
      <EditorWorkspace
        document={document}
        onAdd={mutations.add}
        onSelect={(id) => dispatch({ type: "select", id })}
        onMove={mutations.move}
        onEdit={(id, content) => dispatch({ type: "edit", id, content })}
        onSave={mutations.save}
        onDelete={mutations.remove}
      />
    </>
  );
}
