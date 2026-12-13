import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { WorkspaceProvider } from '@/contexts/WorkspaceContext';
import { ChatProvider } from '@/contexts/ChatContext';

import { AppShell } from '@/components/layout/AppShell';

import DashboardPage from '@/pages/DashboardPage';
import ProjectsPage from '@/pages/ProjectsPage';
import RepositoriesPage from '@/pages/RepositoriesPage';
import AssistantPage from '@/pages/AssistantPage';
import CodeWorkspacePage from '@/pages/CodeWorkspacePage';
import CodeIntelligencePage from '@/pages/CodeIntelligencePage';
import DocsAuditorPage from '@/pages/DocsAuditorPage';
import ChangeImpactPage from '@/pages/ChangeImpactPage';
import ProjectMemoryPage from '@/pages/ProjectMemoryPage';
import ProjectAdvisorPage from '@/pages/ProjectAdvisorPage';
import SettingsPage from '@/pages/SettingsPage';
import HelpPage from '@/pages/HelpPage';

export default function App() {
  return (
    <WorkspaceProvider>
      <ChatProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route
                path="/"
                element={<Navigate to="/dashboard" replace />}
              />

              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/repositories" element={<RepositoriesPage />} />
              <Route path="/code" element={<CodeWorkspacePage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/code-intelligence" element={<CodeIntelligencePage />} />
              <Route path="/docs-auditor" element={<DocsAuditorPage />} />
              <Route path="/change-impact" element={<ChangeImpactPage />} />
              <Route path="/memory" element={<ProjectMemoryPage />} />
              <Route path="/advisor" element={<ProjectAdvisorPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/help" element={<HelpPage />} />

              <Route
                path="*"
                element={<Navigate to="/dashboard" replace />}
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </ChatProvider>
    </WorkspaceProvider>
  );
}