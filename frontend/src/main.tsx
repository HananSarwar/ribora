import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";

import { Layout } from "./components/Layout";
import { ComingSoon } from "./pages/ComingSoon";
import { ComparePage } from "./pages/ComparePage";
import { HomePage } from "./pages/home/HomePage";
import { PlanPage } from "./pages/plan/PlanPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { ResultsPage } from "./pages/results/ResultsPage";
import { SimilarPage } from "./pages/SimilarPage";
import { RunningPage } from "./pages/running/RunningPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="tools/compare" element={<ComparePage />} />
          <Route path="tools/similar" element={<SimilarPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:projectId/plan" element={<PlanPage />} />
          <Route path="projects/:projectId" element={<ResultsPage />} />
          <Route path="projects/:projectId/running" element={<RunningPage />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
