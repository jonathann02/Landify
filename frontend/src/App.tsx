import { useEffect, useRef } from "react";
import { Route, Routes, useLocation } from "react-router-dom";

import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { RequireAuth } from "./components/RequireAuth";
import { AppLayout } from "./layouts/AppLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { SiteEditorPage } from "./pages/SiteEditorPage";
import { PublicSitePage } from "./pages/PublicSitePage";
import { useTranslation } from "./i18n/useTranslation";
import { usePageTitle } from "./components/ui/usePageTitle";
import { PageErrorBoundary } from "./components/ui/PageErrorBoundary";

function App() {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const { t } = useTranslation();

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main-content">{t("nav.skip")}</a>
      <PageErrorBoundary key={pathname} message={t("common.unexpectedError")} reloadLabel={t("common.reload")}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/s/:slug" element={<PublicSitePage />} />
          <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/sites/:siteId/editor" element={<SiteEditorPage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </PageErrorBoundary>
    </>
  );
}

function NotFound() {
  const { t } = useTranslation();
  usePageTitle(t("common.notFound"));
  return <main id="main-content" tabIndex={-1} className="p-6"><h1>{t("common.notFound")}</h1></main>;
}

export default App;

