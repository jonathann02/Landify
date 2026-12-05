import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { GlassCard } from "../components/ui/GlassCard";
import { usePageTitle } from "../components/ui/usePageTitle";
import { SectionPalette } from "../components/SectionPalette";
import { SectionCanvas } from "../components/SectionCanvas";
import { SectionInspector } from "../components/SectionInspector";
import { sectionLabel, type SectionContent, type SectionType } from "../sections/sectionTypes";
import { getSiteById, publishSite, type SiteWithSections } from "../services/siteService";
import { createSection, deleteSection, reorderSections, updateSection, type Section } from "../services/sectionService";
import { useTranslation } from "../i18n/useTranslation";
import type { TranslationKey } from "../i18n";
import { clearAuthToken } from "../api/authToken";
import { hasHttpStatus } from "../api/client";

const pendingLabel = {
  create: "editor.creatingSection",
  save: "editor.saving",
  delete: "editor.deleting",
  reorder: "editor.reordering",
  publish: "editor.publishing",
} as const;

export function SiteEditorPage() {
  const { siteId } = useParams<{ siteId: string }>();
  return <SiteEditor key={siteId} siteId={siteId} />;
}

function SiteEditor({ siteId }: { siteId: string | undefined }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [site, setSite] = useState<SiteWithSections | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [pending, setPending] = useState<keyof typeof pendingLabel | null>(null);
  const [status, setStatus] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [keyboardTarget, setKeyboardTarget] = useState<string | null>(null);

  const paletteTitle = useRef<HTMLHeadingElement>(null);
  const inspectorTitle = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<"palette" | "inspector" | HTMLElement | null>(null);

  usePageTitle(site?.name ? `${site.name} – ${t("editor.title")}` : t("editor.title"));

  const keyboardCoordinates: KeyboardCoordinateGetter = (event, { active, context, currentCoordinates }) => {
    const offset = event.code === "ArrowUp" ? -1 : event.code === "ArrowDown" ? 1 : 0;
    if (!offset) return;
    event.preventDefault();

    // Choose the next list position even when a section is taller than the viewport.
    const index = sections.findIndex((section) => section.id === (context.over?.id ?? active));
    const target = index >= 0 ? sections[index + offset] : undefined;
    const rect = target && context.droppableRects.get(target.id);
    if (!target || !rect) return;

    setKeyboardTarget(target.id);
    return { x: currentCoordinates.x, y: rect.top };
  };
  const detectDrop: CollisionDetection = (args) => {
    if (keyboardTarget !== null) return [{ id: keyboardTarget }];
    return args.active.data.current?.from === "palette" ? pointerWithin(args) : closestCenter(args);
  };
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates, scrollBehavior: "auto" }),
  );

  const selected = sections.find((section) => section.id === selectedId) ?? null;
  const busy = pending !== null;
  const nameOf = (section: Pick<Section, "type">) => t(sectionLabel(section.type));

  const handleUnauthorized = useCallback((reason: unknown) => {
    if (!hasHttpStatus(reason, 401)) return;
    clearAuthToken();
    navigate("/login");
  }, [navigate]);

  useEffect(() => {
    if (!siteId) return;
    const controller = new AbortController();
    const { signal } = controller;
    getSiteById(siteId, signal)
      .then((result) => {
        if (signal.aborted) return;
        const ordered = [...result.sections].sort((a, b) => a.sortOrder - b.sortOrder);
        setSite(result);
        setSections(ordered);
        setSelectedId(ordered[0]?.id ?? null);
      })
      .catch((reason: unknown) => {
        if (signal.aborted) return;
        setError("editor.loadError");
        handleUnauthorized(reason);
      })
      .finally(() => { if (!signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, [siteId, handleUnauthorized]);

  useEffect(() => {
    const target = pendingFocus.current;
    pendingFocus.current = null;

    if (target === "palette") paletteTitle.current?.focus();
    else if (target === "inspector") inspectorTitle.current?.focus();
    else if (target?.isConnected && document.activeElement === document.body) target.focus();
  }, [sections]);

  function begin(action: keyof typeof pendingLabel) {
    setPending(action);
    setError(null);
    setStatus("");
  }

  function fail(key: TranslationKey, reason: unknown) {
    setError(key);
    handleUnauthorized(reason);
  }

  async function handleCreate(type: SectionType) {
    if (!siteId || busy) return;
    begin("create");

    try {
      const sortOrder = (sections.at(-1)?.sortOrder ?? -1) + 1;
      const created = await createSection(siteId, { type, sortOrder });
      pendingFocus.current = "inspector";
      setSections((current) => [...current, created]);
      setSelectedId(created.id);
      setStatus(t("editor.added", { name: nameOf(created), position: sections.length + 1 }));
    } catch (reason) {
      fail("editor.createError", reason);
    } finally {
      setPending(null);
    }
  }

  async function handleDelete() {
    if (!siteId || !selected || busy) return;
    begin("delete");

    try {
      await deleteSection(siteId, selected.id);
      const index = sections.indexOf(selected);
      const next = sections[index + 1] ?? sections[index - 1];
      pendingFocus.current = next ? "inspector" : "palette";
      setSections((current) => current.filter((section) => section.id !== selected.id));
      setSelectedId(next?.id ?? null);
      setStatus(t("editor.deleted", { name: nameOf(selected) }));
    } catch (reason) {
      fail("editor.deleteError", reason);
    } finally {
      setPending(null);
    }
  }

  function updateDraft(id: string, content: SectionContent["content"]) {
    setSections((current) => current.map((section) => section.id === id
      ? { ...section, content: { type: section.type, content } as SectionContent }
      : section));
  }

  async function handleSave(id: string, content: SectionContent["content"]) {
    const target = sections.find((section) => section.id === id);
    if (!siteId || !target || busy) return;
    begin("save");

    try {
      const updated = await updateSection(siteId, id, {
        type: target.type,
        sortOrder: target.sortOrder,
        content: { type: target.type, content } as SectionContent,
      });
      setSections((current) => current.map((section) => section.id !== id
        ? section
        : { ...updated, content: section === target ? updated.content : section.content }));
      setStatus(t("editor.saved", { name: nameOf(target) }));
    } catch (reason) {
      fail("editor.saveError", reason);
    } finally {
      setPending(null);
    }
  }

  async function moveSection(from: number, to: number) {
    if (!siteId || busy || from < 0 || to < 0 || to >= sections.length || from === to) return;

    const reordered = arrayMove(sections, from, to).map((section, index) => ({ ...section, sortOrder: index }));
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) pendingFocus.current = activeElement;
    begin("reorder");
    setSections(reordered);

    try {
      await reorderSections(siteId, reordered.map((section) => section.id));
      setStatus(t("editor.moved", { name: nameOf(sections[from]), position: to + 1 }));
    } catch (reason) {
      const rollbackFocus = document.activeElement;
      if (rollbackFocus instanceof HTMLElement) pendingFocus.current = rollbackFocus;
      setSections((current) => {
        const byId = new Map(current.map((section) => [section.id, section]));
        return sections.map((section) => ({ ...(byId.get(section.id) ?? section), sortOrder: section.sortOrder }));
      });
      fail("editor.reorderError", reason);
    } finally {
      setPending(null);
    }
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setKeyboardTarget(null);
    if (!over) return;
    if (active.data.current?.from === "palette") {
      void handleCreate(active.data.current.sectionType as SectionType);
      return;
    }
    const from = sections.findIndex((section) => section.id === active.id);
    const to = sections.findIndex((section) => section.id === over.id);
    void moveSection(from, to);
  }

  async function handlePublish() {
    if (!siteId || busy) return;
    begin("publish");

    try {
      setSite(await publishSite(siteId));
      setStatus(t("editor.published"));
    } catch (reason) {
      fail("editor.publishError", reason);
    } finally {
      setPending(null);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectDrop}
      onDragStart={({ active, activatorEvent }) => {
        if (activatorEvent.type === "keydown") setKeyboardTarget(String(active.id));
      }}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setKeyboardTarget(null)}
      accessibility={{
        screenReaderInstructions: { draggable: t("editor.dragInstructions") },
        announcements: {
          onDragStart({ active }) {
            const type = active.data.current?.sectionType ?? sections.find((section) => section.id === active.id)?.type;
            return t("editor.dragStart", { name: t(sectionLabel(type ?? "")) });
          },
          onDragOver({ active, over }) {
            const index = over?.id === "canvas" ? sections.length : sections.findIndex((section) => section.id === over?.id);
            const type = active.data.current?.sectionType ?? sections.find((section) => section.id === active.id)?.type;
            if (index >= 0) return t("editor.dragOver", { name: t(sectionLabel(type ?? "")), position: index + 1 });
          },
          onDragEnd: () => t("editor.dragEnd"),
          onDragCancel: () => t("editor.dragCancel"),
        },
      }}
    >
      <div className="space-y-6 py-6 lg:px-4">
        <h1 className="break-words text-2xl font-semibold text-white">{site?.name ?? t("editor.title")}</h1>
        <p role="status" className={isLoading || pending || status ? "text-sm text-white/90" : "sr-only"}>
          {isLoading && siteId ? t("editor.loading") : pending ? t(pendingLabel[pending]) : status}
        </p>
        {(error || !siteId) && (
          <p role="alert" className="rounded-xl border border-red-300/60 bg-red-900/30 p-3 text-red-100">
            {t(error ?? "editor.invalidSite")}
          </p>
        )}

        {site && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePublish}
                aria-disabled={busy}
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

            <div className="grid gap-5 lg:grid-cols-[minmax(11rem,1fr)_minmax(0,3fr)_minmax(16rem,1.5fr)]">
              <section aria-labelledby="palette-title" className="min-w-0">
                <GlassCard hoverEffect={false} className="space-y-3 p-3 sm:p-5">
                  <h2 id="palette-title" ref={paletteTitle} tabIndex={-1} className="text-lg font-semibold">{t("editor.paletteTitle")}</h2>
                  <p className="text-sm text-white/80">{t("editor.paletteSubtitle")}</p>
                  <SectionPalette busy={busy} onAdd={handleCreate} />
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
                      setSelectedId(id);
                      inspectorTitle.current?.focus();
                    }}
                    onMove={(id, offset) => {
                      const index = sections.findIndex((section) => section.id === id);
                      void moveSection(index, index + offset);
                    }}
                  />
                </GlassCard>
              </section>

              <section id="section-inspector" aria-labelledby="inspector-title" className="min-w-0">
                <GlassCard hoverEffect={false} className="space-y-3 p-3 sm:p-5">
                  <h2 id="inspector-title" tabIndex={-1} ref={inspectorTitle} className="text-lg font-semibold">{t("editor.inspectorTitle")}</h2>
                  <SectionInspector
                    key={selectedId}
                    section={selected}
                    onChange={updateDraft}
                    onSave={handleSave}
                    onDelete={() => setConfirmDelete(true)}
                    busy={busy}
                    isSaving={pending === "save"}
                    isDeleting={pending === "delete"}
                  />
                </GlassCard>
              </section>
            </div>
          </>
        )}

        <ConfirmDialog
          open={confirmDelete}
          title={t("editor.deleteSection")}
          description={t("editor.deleteSectionConfirm")}
          onClose={(confirmed) => {
            setConfirmDelete(false);
            if (confirmed) void handleDelete();
          }}
        />
      </div>
    </DndContext>
  );
}
