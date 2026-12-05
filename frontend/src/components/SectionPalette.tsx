import { useDraggable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { useTranslation } from "../i18n/useTranslation";
import type { EditorDragData } from "../editor/editorDragData";
import { sectionLabel, SECTION_TYPES, type SectionType } from "../sections/sectionTypes";

export function SectionPalette({ busy, onAdd }: { busy: boolean; onAdd: (type: SectionType) => void }) {
  return (
    <ul className="space-y-2">
      {SECTION_TYPES.map((type) => (
        <li key={type}><PaletteItem type={type} busy={busy} onAdd={onAdd} /></li>
      ))}
    </ul>
  );
}

function PaletteItem({ type, busy, onAdd }: {
  type: SectionType;
  busy: boolean;
  onAdd: (type: SectionType) => void;
}) {
  const { t } = useTranslation();
  const { setNodeRef, listeners, transform, isDragging } = useDraggable({
    id: `palette-${type}`,
    data: { from: "palette", sectionType: type } satisfies EditorDragData,
    disabled: busy,
  });

  return (
    <button
      type="button"
      ref={setNodeRef}
      onPointerDown={(event) => { listeners?.onPointerDown?.(event); }}
      onClick={() => { if (!busy) onAdd(type); }}
      aria-disabled={busy}
      style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}
      className={`relative flex w-full items-center gap-2 rounded-2xl border border-white/40 px-4 py-3 text-left font-semibold text-white hover:bg-white/10 ${isDragging ? "z-10 bg-indigo-900 shadow-lg" : "bg-white/5"}`}
    >
      <Plus size={16} aria-hidden="true" className="shrink-0" />
      {t("editor.add", { name: t(sectionLabel(type)) })}
    </button>
  );
}
