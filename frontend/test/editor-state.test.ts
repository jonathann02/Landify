import { describe, expect, it } from "vitest";
import { editorReducer, getDisplayedSections, planReorder, type EditorDocument, type EditorState } from "../src/editor/editorState";
import { DEFAULT_SECTIONS } from "../src/sections/sectionTypes";
import { decodeSection } from "../src/services/sectionDto";
import { sectionDto, siteDto } from "./fixtures";

const first = decodeSection(sectionDto("first", 2));
const second = decodeSection(sectionDto("second", 7));

function ready(state: EditorState): EditorDocument {
  if (state.phase !== "ready") throw new Error("Expected editor document");
  return state;
}

function open() {
  return ready(editorReducer({ phase: "loading" }, {
    type: "loaded",
    site: { ...siteDto(), sections: [second, first] },
  }));
}

function reorder() {
  const mutation = planReorder([first, second], "second", 0);
  if (!mutation) throw new Error("Expected a valid move");
  return mutation;
}

describe("editor state", () => {
  it("normalizes the initial order and selects the first visible section", () => {
    const { selectedId, sections } = open();
    expect(selectedId).toBe("first");
    expect(sections.map(section => section.id)).toEqual(["first", "second"]);
  });

  it.each([["missing", 0], ["first", 0], ["first", -1], ["first", 2]])("ignores invalid/no-op movement of %s to %d", (id, index) => {
    expect(planReorder([first, second], id, index)).toBeUndefined();
  });

  it("displays the optimistic order then commits it with normalized positions", () => {
    const pending = ready(editorReducer(open(), { type: "mutationStarted", mutation: reorder() }));
    expect(pending.sections.map(section => section.id)).toEqual(["first", "second"]);
    expect(getDisplayedSections(pending).map(section => section.id)).toEqual(["second", "first"]);
    const done = ready(editorReducer(pending, { type: "mutationSucceeded", result: { kind: "reorder" } }));
    expect(done.sections.map(({ id, sortOrder }) => [id, sortOrder])).toEqual([["second", 0], ["first", 1]]);
    expect(done.activity).toMatchObject({ status: "succeeded", notice: { kind: "moved", position: 1 } });
  });

  it("restores the original order and retains changes entered during a failed reorder", () => {
    const pending = ready(editorReducer(open(), { type: "mutationStarted", mutation: reorder() }));
    const draft = { ...DEFAULT_SECTIONS.hero, content: { ...DEFAULT_SECTIONS.hero.content, heading: "Draft during reorder" } };
    const edited = editorReducer(pending, { type: "edit", id: "second", content: draft });
    const rolledBack = ready(editorReducer(edited, { type: "mutationFailed" }));
    expect(getDisplayedSections(rolledBack).map(({ id, sortOrder }) => [id, sortOrder])).toEqual([["first", 2], ["second", 7]]);
    expect(rolledBack.sections[1]?.content).toEqual(draft.content);
    expect(rolledBack.activity).toEqual({ status: "failed", kind: "reorder" });
  });

  it("cannot overwrite a section with another variant or start a second mutation", () => {
    const loaded = open();
    const wrongType = ready(editorReducer(loaded, { type: "edit", id: "first", content: DEFAULT_SECTIONS.features }));
    expect(wrongType.sections).toEqual(loaded.sections);
    const pending = editorReducer(loaded, { type: "mutationStarted", mutation: reorder() });
    expect(editorReducer(pending, { type: "mutationStarted", mutation: { kind: "publish" } })).toBe(pending);
    expect(editorReducer(pending, { type: "mutationSucceeded", result: { kind: "delete" } })).toBe(pending);
  });

  it("keeps a newer local draft while applying metadata from a delayed save", () => {
    const pending = editorReducer(open(), { type: "mutationStarted", mutation: {
      kind: "save", id: first.id, sortOrder: first.sortOrder, previousContent: first.content, draft: DEFAULT_SECTIONS.hero,
    } });
    const draft = { ...DEFAULT_SECTIONS.hero, content: { ...DEFAULT_SECTIONS.hero.content, heading: "Later edit" } };
    const edited = editorReducer(pending, { type: "edit", id: first.id, content: draft });
    const updatedAt = "2026-03-01T10:00:00Z";
    const saved = ready(editorReducer(edited, {
      type: "mutationSucceeded",
      result: { kind: "save", section: { ...decodeSection(sectionDto(first.id, 2, "Saved snapshot")), updatedAt } },
    }));
    expect(saved.sections[0]).toMatchObject({ updatedAt, content: draft.content });
  });

  it("keeps the previous ordering snapshot when a save observes a remote reorder", () => {
    const pending = editorReducer(open(), { type: "mutationStarted", mutation: {
      kind: "save", id: first.id, sortOrder: first.sortOrder, previousContent: first.content, draft: DEFAULT_SECTIONS.hero,
    } });
    const saved = ready(editorReducer(pending, {
      type: "mutationSucceeded",
      result: { kind: "save", section: decodeSection(sectionDto(first.id, 9, "Saved content")) },
    }));
    expect(saved.sections[0]).toMatchObject({ sortOrder: 2, content: { heading: "Saved content" } });
    expect(planReorder(saved.sections, first.id, 1)).toMatchObject({ expectedSortOrders: { first: 2, second: 7 } });
  });

  it("moves selection to the remaining section when the selected one is deleted", () => {
    const pending = editorReducer(open(), { type: "mutationStarted", mutation: { kind: "delete", id: "first" } });
    const deleted = ready(editorReducer(pending, { type: "mutationSucceeded", result: { kind: "delete" } }));
    expect(deleted.selectedId).toBe("second");
    expect(deleted.sections.map(section => section.id)).toEqual(["second"]);
  });

  it("applies published metadata without replacing local section drafts", () => {
    const edited = ready(editorReducer(open(), { type: "edit", id: "first", content: DEFAULT_SECTIONS.hero }));
    const pending = editorReducer(edited, { type: "mutationStarted", mutation: { kind: "publish" } });
    const published = ready(editorReducer(pending, { type: "mutationSucceeded", result: {
      kind: "publish", site: { ...edited.site, isPublished: true, slug: "campaign" },
    } }));
    expect(published.site.slug).toBe("campaign");
    expect(published.sections).toEqual(edited.sections);
  });
});
