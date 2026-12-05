import { useEffect, useReducer, useState } from "react";
import { getSiteById } from "../services/siteService";
import { editorReducer } from "./editorState";

export function useEditorDocument(siteId: string | undefined) {
  const [state, dispatch] = useReducer(editorReducer, { phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!siteId) return;
    const controller = new AbortController();
    const { signal } = controller;

    getSiteById(siteId, signal).then(
      (site) => { if (!signal.aborted) dispatch({ type: "loaded", site }); },
      () => {
        if (signal.aborted) return;
        dispatch({ type: "loadFailed" });
      },
    );
    return () => controller.abort();
  }, [siteId, attempt]);

  return { state, dispatch, reload() {
    dispatch({ type: "loading" });
    setAttempt((previous) => previous + 1);
  } };
}
