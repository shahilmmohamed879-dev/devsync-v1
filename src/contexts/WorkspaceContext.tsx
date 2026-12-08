import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { fetchData, type BackendStatus } from '@/lib/dataService';

import type {
  ActivityEvent,
  DocFinding,
  MemoryEntry,
  Project,
  Repository,
} from '@/types';

interface WorkspaceState {
  projects: Project[];
  repositories: Repository[];
  activity: ActivityEvent[];
  findings: DocFinding[];
  memory: MemoryEntry[];
  status: BackendStatus;
  loading: boolean;
  error: string | null;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  activeProject: Project | null;
  refresh: () => Promise<void>;
  addProject: (p: Project) => void;
  patchProject: (id: string, patch: Partial<Project>) => void;
  removeProject: (id: string) => void;
  patchFinding: (id: string, patch: Partial<DocFinding>) => void;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [findings, setFindings] = useState<DocFinding[]>([]);
  const [memory, setMemory] = useState<MemoryEntry[]>([]);

  const [status, setStatus] = useState<BackendStatus>('loading');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  // Load workspace data.
  // Initial loading displays the application loading screen.
  // Background refreshes update data without unmounting the current page.
  const load = useCallback(async (initialLoad = false) => {
    if (initialLoad) {
      setLoading(true);
    }

    try {
      const {
        snapshot,
        status: backendStatus,
        error: backendError,
      } = await fetchData();

      setProjects(snapshot.projects);
      setRepositories(snapshot.repositories);
      setActivity(snapshot.activity);
      setFindings(snapshot.findings);
      setMemory(snapshot.memory);

      setStatus(backendStatus);
      setError(backendError);
    } catch (loadError) {
      console.error('WORKSPACE DATA LOAD ERROR:', loadError);

      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Unable to load workspace data.'
      );
    } finally {
      if (initialLoad) {
        setLoading(false);
      }
    }
  }, []);

  // Load data once when the workspace provider mounts.
  useEffect(() => {
    void load(true);
  }, [load]);

  // Background refresh deliberately does not change loading.
  const refresh = useCallback(async () => {
    await load(false);
  }, [load]);

  const value = useMemo<WorkspaceState>(
    () => ({
      projects,
      repositories,
      activity,
      findings,
      memory,
      status,
      loading,
      error,
      activeProjectId,
      setActiveProjectId,

      activeProject:
        projects.find((project) => project.id === activeProjectId) ?? null,

      refresh,

      addProject: (project) =>
        setProjects((previous) => [project, ...previous]),

      patchProject: (id, patch) =>
        setProjects((previous) =>
          previous.map((project) =>
            project.id === id ? { ...project, ...patch } : project
          )
        ),

      removeProject: (id) =>
        setProjects((previous) =>
          previous.filter((project) => project.id !== id)
        ),

      patchFinding: (id, patch) =>
        setFindings((previous) =>
          previous.map((finding) =>
            finding.id === id ? { ...finding, ...patch } : finding
          )
        ),
    }),
    [
      projects,
      repositories,
      activity,
      findings,
      memory,
      status,
      loading,
      error,
      activeProjectId,
      refresh,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceState {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }

  return context;
}