import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";

import "./index.css";
import App from "./App.tsx";
import { LanguageProvider } from "./i18n/LanguageProvider";
import { removeLegacyAuthToken } from "./api/authToken";

removeLegacyAuthToken();

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Landify requires a #root element.");

function reportRenderError(error: unknown) {
  if (import.meta.env.DEV) console.error(error);
  else console.error("Landify could not render the requested view.");
}

createRoot(rootElement, {
  onCaughtError: reportRenderError,
  onUncaughtError: reportRenderError,
  onRecoverableError: reportRenderError,
}).render(
  <StrictMode>
    <LanguageProvider>
      <BrowserRouter>
        <MotionConfig reducedMotion="user">
          <App />
        </MotionConfig>
      </BrowserRouter>
    </LanguageProvider>
  </StrictMode>,
);

