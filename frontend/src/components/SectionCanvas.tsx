import { useDndContext, useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useTranslation } from "../i18n/useTranslation";
import { sectionLabel, type Section } from "../sections/sectionTypes";
import { SectionRenderer } from "./SectionRenderer";
import { readEditorDragData, type EditorDragData } from "../editor/editorDragData";

interface SectionCanvasProps {
  sections: Section[];
  selectedId: string | null;
  busy: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
}

export function SectionCanvas({ sections, selectedId, busy, onSelect, onMove }: SectionCanvasProps) {
  const { active } = useDndContext();
  const { setNodeRef, isOver } = useDroppable({
    id: "canvas",
    disabled: readEditorDragData(active?.data.current)?.from === "canvas",
  });
  const { t } = useTranslation();

  return (
    <div ref={setNodeRef} className={`min-h-[200px] rounded-2xl border bg-white/5 p-2 sm:p-3 ${isOver ? "border-indigo-300" : "border-white/20"}`}>
      {sections.length === 0 ? (
        <p className="flex min-h-[180px] items-center justify-center p-2 text-center text-sm text-white/80">
          {t("editor.canvasEmpty")}
        </p>
      ) : (
        <SortableContext items={sections.map((section) => section.id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-4">
            {sections.map((section, index) => (
              <SectionCard
                key={section.id}
                section={section}
                index={index}
                count={sections.length}
                selected={selectedId === section.id}
                busy={busy}
                onSelect={onSelect}
                onMove={onMove}
              />
            ))}
          </ol>
        </SortableContext>
      )}
    </div>
  );
}

function SectionCard({ section, index, count, selected, busy, onSelect, onMove }: {
  section: Section;
  index: number;
  count: number;
  selected: boolean;
  busy: boolean;
  onSelect: SectionCanvasProps["onSelect"];
  onMove: SectionCanvasProps["onMove"];
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.id, data: { from: "canvas" } satisfies EditorDragData, disabled: { draggable: busy || count < 2, droppable: busy } });

  const { t } = useTranslation();
  const name = t(sectionLabel(section.type));
  const position = index + 1;
  const controlClass = "min-h-8 rounded-lg border border-white/50 px-2 py-1 text-sm hover:bg-white/10 aria-disabled:opacity-60";

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative rounded-xl border p-3 text-white ${selected ? "border-indigo-300 bg-indigo-500/10" : "border-white/30 bg-white/5"} ${isDragging ? "z-10 shadow-lg shadow-indigo-950" : ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{name}</h3>
        <p className="text-sm text-white/80">
          {selected && <span className="mr-2 font-semibold">{t("editor.selected")}{" "}</span>}
          {t("editor.position", { position })}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={controlClass}
          aria-label={t("editor.edit", { name, position })}
          aria-current={selected ? "true" : undefined}
          aria-controls="section-inspector"
          aria-disabled={busy}
          onClick={() => { if (!busy) onSelect(section.id); }}
        >
          {t("editor.editButton")}
        </button>
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...listeners}
          aria-describedby={attributes["aria-describedby"]}
          aria-label={t("editor.drag", { name, position })}
          aria-disabled={busy || count < 2}
          className={`${controlClass} touch-none`}
        >
          <GripVertical size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={controlClass}
          aria-label={t("editor.moveUp", { name, position })}
          aria-disabled={busy || index === 0}
          onClick={() => { if (!busy && index > 0) onMove(section.id, index - 1); }}
        >
          {t("editor.up")}
        </button>
        <button
          type="button"
          className={controlClass}
          aria-label={t("editor.moveDown", { name, position })}
          aria-disabled={busy || position === count}
          onClick={() => { if (!busy && position < count) onMove(section.id, index + 1); }}
        >
          {t("editor.down")}
        </button>
      </div>
      <div className="mt-3 rounded-xl border border-white/20 bg-white/5 p-2">
        <SectionRenderer section={section} preview />
      </div>
    </li>
  );
}
