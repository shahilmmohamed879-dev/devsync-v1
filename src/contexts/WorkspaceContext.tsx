import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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

  const load = async () => {
    setLoading(true);
    const { snapshot, status, error } = await fetchData();
    setProjects(snapshot.projects);
    setRepositories(snapshot.repositories);
    setActivity(snapshot.activity);
    setFindings(snapshot.findings);
    setMemory(snapshot.memory);
    setStatus(status);
    setError(error);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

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
      activeProject: projects.find((p) => p.id === activeProjectId) ?? null,
      refresh: load,
      addProject: (p) => setProjects((prev) => [p, ...prev]),
      patchProject: (id, patch) =>
        setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p))),
      removeProject: (id) => setProjects((prev) => prev.filter((p) => p.id !== id)),
      patchFinding: (id, patch) =>
        setFindings((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f))),
    }),
    [projects, repositories, activity, findings, memory, status, loading, error, activeProjectId],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
