import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";

import "./index.css";
import App from "./App.tsx";
import { LanguageProvider } from "./i18n/LanguageProvider";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Landify requires a #root element.");

createRoot(rootElement).render(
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

