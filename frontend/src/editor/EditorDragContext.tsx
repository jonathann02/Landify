import { useState, type ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type Active,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { useTranslation } from "../i18n/useTranslation";
import { sectionLabel, SECTION_TYPES, type SectionType } from "../sections/sectionTypes";
import type { Section } from "../services/sectionService";

interface EditorDragContextProps {
  children: ReactNode;
  sections: Section[];
  onAdd: (type: SectionType) => void;
  onMove: (id: string, toIndex: number) => void;
}

function paletteType(active: Active): SectionType | undefined {
  const type: unknown = active.data.current?.sectionType;
  return SECTION_TYPES.find((entry) => entry === type);
}

export function EditorDragContext({ children, sections, onAdd, onMove }: EditorDragContextProps) {
  const { t } = useTranslation();
  const [keyboardTarget, setKeyboardTarget] = useState<string | null>(null);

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

  function dragName(active: Active) {
    const type = paletteType(active) ?? sections.find((section) => section.id === active.id)?.type;
    return t(sectionLabel(type ?? ""));
  }

  function handleDrop({ active, over }: DragEndEvent) {
    setKeyboardTarget(null);
    if (!over) return;
    if (active.data.current?.from === "palette") {
      const type = paletteType(active);
      if (type) onAdd(type);
    } else if (active.id !== over.id) {
      const toIndex = sections.findIndex((section) => section.id === over.id);
      if (toIndex >= 0) onMove(String(active.id), toIndex);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectDrop}
      onDragStart={({ active, activatorEvent }) => {
        if (activatorEvent.type === "keydown") setKeyboardTarget(String(active.id));
      }}
      onDragEnd={handleDrop}
      onDragCancel={() => setKeyboardTarget(null)}
      accessibility={{
        screenReaderInstructions: { draggable: t("editor.dragInstructions") },
        announcements: {
          onDragStart: ({ active }) => t("editor.dragStart", { name: dragName(active) }),
          onDragOver({ active, over }) {
            const index = over?.id === "canvas" ? sections.length : sections.findIndex((section) => section.id === over?.id);
            if (index >= 0) return t("editor.dragOver", { name: dragName(active), position: index + 1 });
          },
          onDragEnd: () => t("editor.dragEnd"),
          onDragCancel: () => t("editor.dragCancel"),
        },
      }}
    >
      {children}
    </DndContext>
  );
}
