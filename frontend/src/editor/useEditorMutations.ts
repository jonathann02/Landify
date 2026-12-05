import { useEffect, useRef, type Dispatch } from "react";
import type { SectionContent, SectionType } from "../sections/sectionTypes";
import { persistEditorMutation, type EditorMutation } from "./editorMutations";
import { planReorder, type EditorAction, type EditorDocument } from "./editorState";

export function useEditorMutations(
  document: EditorDocument,
  dispatch: Dispatch<EditorAction>,
  onError: (reason: unknown) => void,
) {
  const inFlight = useRef<AbortController | null>(null);
  const { site, sections, activity } = document;

  useEffect(() => () => {
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  async function run(mutation: EditorMutation) {
    if (activity.status === "pending" || inFlight.current) return;

    const controller = new AbortController();
    inFlight.current = controller;
    dispatch({ type: "mutationStarted", mutation });
    try {
      const result = await persistEditorMutation(site.id, mutation, controller.signal);
      if (!controller.signal.aborted) dispatch({ type: "mutationSucceeded", result });
    } catch (reason) {
      if (controller.signal.aborted) return;
      dispatch({ type: "mutationFailed" });
      onError(reason);
    } finally {
      if (inFlight.current === controller) inFlight.current = null;
    }
  }

  return {
    add(sectionType: SectionType) {
      void run({ kind: "create", sectionType, sortOrder: (sections.at(-1)?.sortOrder ?? -1) + 1 });
    },
    save(id: string, draft: SectionContent) {
      const section = sections.find((entry) => entry.id === id);
      if (section?.type === draft.type) {
        void run({ kind: "save", id, sortOrder: section.sortOrder, previousContent: section.content, draft });
      }
    },
    remove(id: string) {
      if (sections.some((section) => section.id === id)) void run({ kind: "delete", id });
    },
    move(id: string, toIndex: number) {
      const reorder = planReorder(sections, id, toIndex);
      if (reorder) void run(reorder);
    },
    publish() {
      void run({ kind: "publish" });
    },
  };
}
