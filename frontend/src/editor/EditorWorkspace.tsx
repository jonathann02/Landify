import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { SectionCanvas } from "../components/SectionCanvas";
import { SectionInspector } from "../components/SectionInspector";
import { SectionPalette } from "../components/SectionPalette";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { GlassCard } from "../components/ui/GlassCard";
import { useTranslation } from "../i18n/useTranslation";
import type { SectionContent, SectionType } from "../sections/sectionTypes";
import { EditorDragContext } from "./EditorDragContext";
import { getDisplayedSections, type EditorDocument } from "./editorState";

interface EditorWorkspaceProps {
  document: EditorDocument;
  onAdd: (type: SectionType) => void;
  onSelect: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onEdit: (id: string, content: SectionContent) => void;
  onSave: (id: string, content: SectionContent) => void;
  onDelete: (id: string) => void;
}

export function EditorWorkspace({ document: editor, onAdd, onSelect, onMove, onEdit, onSave, onDelete }: EditorWorkspaceProps) {
  const { t } = useTranslation();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const paletteTitle = useRef<HTMLHeadingElement>(null);
  const inspectorTitle = useRef<HTMLHeadingElement>(null);
  const reorderFocus = useRef<HTMLElement | null>(null);
  const { activity, selectedId, sections: committedSections } = editor;
  const sections = useMemo(() => getDisplayedSections({ sections: committedSections, activity }), [committedSections, activity]);
  const selected = sections.find((section) => section.id === selectedId) ?? null;
  const pending = activity.status === "pending" ? activity.mutation.kind : null;
  const busy = pending !== null;
  const hasSections = sections.length > 0;

  useLayoutEffect(() => {
    if (reorderFocus.current?.isConnected && document.activeElement === document.body) {
      reorderFocus.current.focus();
    }
    if (pending !== "reorder") reorderFocus.current = null;
  }, [sections, pending]);

  useLayoutEffect(() => {
    if (activity.status !== "succeeded") return;
    if (activity.notice.kind === "created" || (activity.notice.kind === "deleted" && hasSections)) {
      inspectorTitle.current?.focus();
    } else if (activity.notice.kind === "deleted") {
      paletteTitle.current?.focus();
    }
  }, [activity, hasSections]);

  function handleMove(id: string, toIndex: number) {
    if (busy) return;
    if (document.activeElement instanceof HTMLElement) reorderFocus.current = document.activeElement;
    onMove(id, toIndex);
  }

  return (
    <EditorDragContext sections={sections} onAdd={onAdd} onMove={handleMove}>
      <div
        className="grid gap-5 lg:grid-cols-[minmax(11rem,1fr)_minmax(0,3fr)_minmax(16rem,1.5fr)]"
        onFocusCapture={(event) => {
          if (pending === "reorder") reorderFocus.current = event.target;
        }}
      >
        <section aria-labelledby="palette-title" className="min-w-0">
          <GlassCard hoverEffect={false} className="space-y-3 p-3 sm:p-5">
            <h2 id="palette-title" ref={paletteTitle} tabIndex={-1} className="text-lg font-semibold">{t("editor.paletteTitle")}</h2>
            <p className="text-sm text-white/80">{t("editor.paletteSubtitle")}</p>
            <SectionPalette busy={busy} onAdd={onAdd} />
          </GlassCard>
        </section>

        <section aria-labelledby="canvas-title" className="min-w-0">
          <GlassCard hoverEffect={false} className="space-y-3 p-3 sm:p-5">
            <h2 id="canvas-title" className="text-lg font-semibold">{t("editor.canvasTitle")}</h2>
            <p className="text-sm text-white/80">{t("editor.canvasSubtitle")}</p>
            <SectionCanvas
              sections={sections}
              selectedId={selectedId}
              busy={busy}
              onSelect={(id) => {
                onSelect(id);
                inspectorTitle.current?.focus();
              }}
              onMove={handleMove}
            />
          </GlassCard>
        </section>

        <section id="section-inspector" aria-labelledby="inspector-title" className="min-w-0">
          <GlassCard hoverEffect={false} className="space-y-3 p-3 sm:p-5">
            <h2 id="inspector-title" tabIndex={-1} ref={inspectorTitle} className="text-lg font-semibold">{t("editor.inspectorTitle")}</h2>
            <SectionInspector
              key={selectedId}
              section={selected}
              onChange={onEdit}
              onSave={onSave}
              onDelete={() => setDeleteTarget(selectedId)}
              busy={busy}
              isSaving={pending === "save"}
              isDeleting={pending === "delete"}
            />
          </GlassCard>
        </section>
      </div>
      <ConfirmDialog
        open={deleteTarget !== null}
        title={t("editor.deleteSection")}
        description={t("editor.deleteSectionConfirm")}
        onClose={(confirmed) => {
          setDeleteTarget(null);
          if (confirmed && deleteTarget) onDelete(deleteTarget);
        }}
      />
    </EditorDragContext>
  );
}
