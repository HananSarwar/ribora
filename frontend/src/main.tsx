import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";

import { RequireAccount } from "./components/RequireAccount";
import { Layout } from "./components/Layout";
import { AccountProvider } from "./lib/account";
import { NoticeProvider } from "./lib/notice";
import { LogInPage } from "./pages/account/LogInPage";
import { SignUpPage } from "./pages/account/SignUpPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ComparePage } from "./pages/ComparePage";
import { GcPage } from "./pages/tools/GcPage";
import { ToolsPage } from "./pages/tools/ToolsPage";
import { TemplatesPage } from "./pages/templates/TemplatesPage";
import { HistoryPage } from "./pages/history/HistoryPage";
import { CompareRunsPage } from "./pages/compareRuns/CompareRunsPage";
import { HomePage } from "./pages/home/HomePage";
import { PlanPage } from "./pages/plan/PlanPage";
import { ProjectsPage } from "./pages/projects/ProjectsPage";
import { ReportPage } from "./pages/report/ReportPage";
import { ResultsPage } from "./pages/results/ResultsPage";
import { CellPage } from "./pages/learn/CellPage";
import { LessonPage } from "./pages/learn/LessonPage";
import { ProteinPage } from "./pages/search/ProteinPage";
import { SearchPage } from "./pages/search/SearchPage";
import { FindProteinPage } from "./pages/structure/FindProteinPage";
import { StructurePage } from "./pages/structure/StructurePage";
import { SimilarPage } from "./pages/SimilarPage";
import { RunningPage } from "./pages/running/RunningPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AccountProvider>
      <NoticeProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="templates" element={<TemplatesPage />} />
              <Route path="learn" element={<LessonPage />} />
              <Route path="learn/cell" element={<CellPage />} />
              <Route path="tools" element={<ToolsPage />} />
              <Route path="tools/search" element={<SearchPage />} />
              <Route path="tools/search/:accession" element={<ProteinPage />} />
              <Route path="tools/3d" element={<FindProteinPage />} />
              <Route path="tools/3d/:structureId" element={<StructurePage />} />
              <Route path="tools/gc" element={<GcPage />} />
              <Route path="login" element={<LogInPage />} />
              <Route path="signup" element={<SignUpPage />} />
              <Route element={<RequireAccount />}>
                <Route path="tools/compare" element={<ComparePage />} />
                <Route path="tools/similar" element={<SimilarPage />} />
                <Route path="history" element={<HistoryPage />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="projects/:projectId" element={<ResultsPage />} />
                <Route path="projects/:projectId/report" element={<ReportPage />} />
                <Route path="projects/:projectId/compare" element={<CompareRunsPage />} />
                <Route path="projects/:projectId/plan" element={<PlanPage />} />
                <Route path="projects/:projectId/running" element={<RunningPage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </NoticeProvider>
    </AccountProvider>
  </StrictMode>,
);
