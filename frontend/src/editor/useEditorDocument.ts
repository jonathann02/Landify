import { useEffect, useReducer } from "react";
import { getSiteById } from "../services/siteService";
import { editorReducer } from "./editorState";

export function useEditorDocument(siteId: string | undefined, onError: (reason: unknown) => void) {
  const [state, dispatch] = useReducer(editorReducer, { phase: "loading" });

  useEffect(() => {
    if (!siteId) return;
    const controller = new AbortController();
    const { signal } = controller;

    getSiteById(siteId, signal).then(
      (site) => { if (!signal.aborted) dispatch({ type: "loaded", site }); },
      (reason: unknown) => {
        if (signal.aborted) return;
        dispatch({ type: "loadFailed" });
        onError(reason);
      },
    );
    return () => controller.abort();
  }, [siteId, onError]);

  return { state, dispatch };
}
