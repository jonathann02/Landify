import { createSection, deleteSection, reorderSections, updateSection } from "../services/sectionService";
import { publishSite, type SiteSummary } from "../services/siteService";
import type { Section, SectionContent, SectionType } from "../sections/sectionTypes";
import type { Language } from "../i18n";

export type EditorMutation =
  | { kind: "create"; sectionType: SectionType; sortOrder: number; language?: Language }
  | { kind: "save"; id: string; sortOrder: number; expectedUpdatedAt?: string; previousContent: Section["content"]; draft: SectionContent }
  | { kind: "delete"; id: string }
  | { kind: "reorder"; id: string; order: string[]; expectedSortOrders?: Record<string, number> }
  | { kind: "publish" };

export type EditorMutationResult =
  | { kind: "create" | "save"; section: Section }
  | { kind: "delete" | "reorder" }
  | { kind: "publish"; site: SiteSummary };

export async function persistEditorMutation(
  siteId: string,
  mutation: EditorMutation,
  signal: AbortSignal,
): Promise<EditorMutationResult> {
  switch (mutation.kind) {
    case "create": {
      const { sectionType: type, sortOrder, language } = mutation;
      return { kind: "create", section: await createSection(siteId, { type, sortOrder, language }, signal) };
    }
    case "save": {
      const { id, sortOrder, expectedUpdatedAt, draft } = mutation;
      const section = await updateSection(siteId, id, { ...draft, sortOrder, expectedUpdatedAt }, signal);
      return { kind: "save", section };
    }
    case "delete":
      await deleteSection(siteId, mutation.id, signal);
      return { kind: "delete" };
    case "reorder":
      await reorderSections(siteId, mutation.order, signal, mutation.expectedSortOrders);
      return { kind: "reorder" };
    case "publish": {
      const { id, userId, name, slug, isPublished, theme, createdAt, updatedAt } = await publishSite(siteId, signal);
      return { kind: "publish", site: { id, userId, name, slug, isPublished, theme, createdAt, updatedAt } };
    }
  }
}
