import { isRecord } from "../api/json";
import { isSectionType, type SectionType } from "../sections/sectionTypes";

export type EditorDragData =
  | { from: "canvas" }
  | { from: "palette"; sectionType: SectionType };

export function readEditorDragData(value: unknown): EditorDragData | undefined {
  if (!isRecord(value)) return;
  if (value.from === "canvas") return { from: "canvas" };
  if (value.from === "palette" && isSectionType(value.sectionType)) {
    return { from: "palette", sectionType: value.sectionType };
  }
  return undefined;
}
