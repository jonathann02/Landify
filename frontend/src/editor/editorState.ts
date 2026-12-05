import type { Section, SectionContent } from "../sections/sectionTypes";
import type { SiteSummary, SiteWithSections } from "../services/siteService";
import type { EditorMutation, EditorMutationResult } from "./editorMutations";

export type EditorNotice =
  | { kind: "created" | "moved"; sectionType: string; position: number }
  | { kind: "saved" | "deleted"; sectionType: string }
  | { kind: "published" };

export type EditorActivity =
  | { status: "idle" }
  | { status: "pending"; mutation: EditorMutation }
  | { status: "failed"; kind: EditorMutation["kind"]; conflict?: boolean }
  | { status: "succeeded"; notice: EditorNotice };

export interface EditorDocument {
  phase: "ready";
  site: SiteSummary;
  sections: Section[];
  selectedId: string | null;
  activity: EditorActivity;
}

export type EditorState = { phase: "loading" } | { phase: "failed" } | EditorDocument;

export type EditorAction =
  | { type: "loaded"; site: SiteWithSections }
  | { type: "loading" }
  | { type: "loadFailed" }
  | { type: "select"; id: string }
  | { type: "edit"; id: string; content: SectionContent }
  | { type: "mutationStarted"; mutation: EditorMutation }
  | { type: "mutationSucceeded"; result: EditorMutationResult }
  | { type: "mutationFailed"; conflict?: boolean };

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  if (action.type === "loading") return { phase: "loading" };
  if (action.type === "loaded") {
    const { sections, ...site } = action.site;
    const ordered = [...sections].sort((a, b) => a.sortOrder - b.sortOrder);
    return {
      phase: "ready",
      site,
      sections: ordered,
      selectedId: ordered[0]?.id ?? null,
      activity: { status: "idle" },
    };
  }
  if (action.type === "loadFailed") return { phase: "failed" };
  if (state.phase !== "ready") return state;

  switch (action.type) {
    case "select":
      return { ...state, selectedId: action.id };
    case "edit":
      return {
        ...state,
        sections: state.sections.map((section) => section.id === action.id && section.type === action.content.type
          ? { ...section, ...action.content }
          : section),
      };
    case "mutationStarted":
      return state.activity.status === "pending"
        ? state
        : { ...state, activity: { status: "pending", mutation: action.mutation } };
    case "mutationSucceeded":
      return completeMutation(state, action.result);
    case "mutationFailed":
      return state.activity.status === "pending"
        ? { ...state, activity: { status: "failed", kind: state.activity.mutation.kind, ...(action.conflict ? { conflict: true } : {}) } }
        : state;
  }
}

function completeMutation(state: EditorDocument, result: EditorMutationResult): EditorDocument {
  if (state.activity.status !== "pending" || state.activity.mutation.kind !== result.kind) return state;
  const { mutation } = state.activity;

  switch (result.kind) {
    case "create":
      return {
        ...state,
        sections: [...state.sections, result.section],
        selectedId: result.section.id,
        activity: { status: "succeeded", notice: { kind: "created", sectionType: result.section.type, position: state.sections.length + 1 } },
      };
    case "save": {
      if (mutation.kind !== "save") return state;
      const sections = state.sections.map((section) => {
        if (section.id !== result.section.id) return section;
        // A later edit still belongs to the draft, even if the request has now completed.
        return section.content === mutation.previousContent
          ? { ...result.section, sortOrder: section.sortOrder }
          : { ...section, updatedAt: result.section.updatedAt };
      });
      return { ...state, sections, activity: { status: "succeeded", notice: { kind: "saved", sectionType: result.section.type } } };
    }
    case "delete": {
      if (mutation.kind !== "delete") return state;
      const index = state.sections.findIndex((section) => section.id === mutation.id);
      const deleted = state.sections[index];
      if (!deleted) return state;
      const next = state.sections[index + 1] ?? state.sections[index - 1];
      return {
        ...state,
        sections: state.sections.filter((section) => section.id !== mutation.id),
        selectedId: state.selectedId === mutation.id ? next?.id ?? null : state.selectedId,
        activity: { status: "succeeded", notice: { kind: "deleted", sectionType: deleted.type } },
      };
    }
    case "reorder": {
      if (mutation.kind !== "reorder") return state;
      const sectionType = state.sections.find((section) => section.id === mutation.id)?.type ?? "";
      return {
        ...state,
        sections: inOrder(state.sections, mutation.order),
        activity: { status: "succeeded", notice: { kind: "moved", sectionType, position: mutation.order.indexOf(mutation.id) + 1 } },
      };
    }
    case "publish":
      return { ...state, site: result.site, activity: { status: "succeeded", notice: { kind: "published" } } };
  }
}

export function getDisplayedSections({ sections, activity }: Pick<EditorDocument, "sections" | "activity">): Section[] {
  // Keep the committed order until the request succeeds. Dropping the pending order rolls back without replacing drafts.
  return activity.status === "pending" && activity.mutation.kind === "reorder"
    ? inOrder(sections, activity.mutation.order)
    : sections;
}

function inOrder(sections: Section[], order: string[]): Section[] {
  const byId = new Map(sections.map((section) => [section.id, section]));
  return order.flatMap((id, sortOrder) => {
    const section = byId.get(id);
    return section ? [{ ...section, sortOrder }] : [];
  });
}

export function planReorder(sections: Section[], id: string, toIndex: number): EditorMutation | undefined {
  const order = sections.map((section) => section.id);
  const from = order.indexOf(id);
  if (from < 0 || from === toIndex || toIndex < 0 || toIndex >= order.length) return;

  order.splice(from, 1);
  order.splice(toIndex, 0, id);
  const expectedSortOrders = Object.fromEntries(sections.map((section) => [section.id, section.sortOrder]));
  return { kind: "reorder", id, order, expectedSortOrders };
}
