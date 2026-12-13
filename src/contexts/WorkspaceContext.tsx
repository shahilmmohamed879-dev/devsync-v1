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

export interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  private: boolean;
  language: string | null;
  default_branch: string;
  updated_at: string;
}

export interface GitHubResponse {
  connected: boolean;
  user: {
    login: string;
    name: string | null;
    avatar_url: string;
    html_url: string;
  };
  repositories: GitHubRepository[];
}

export interface RepositoryFile {
  path: string;
  sha: string;
  size: number;
  content: string;
}

export interface FetchFilesResponse {
  success: boolean;
  repository: string;
  branch: string;
  total_tree_entries: number;
  eligible_files: number;
  fetched_files: number;
  skipped_files: number;
  tree_truncated: boolean;
  total_content_bytes: number;
  files: RepositoryFile[];
}

export interface CodeIndexResponse {
  success: boolean;
  repository_id: string | null;
  job_id: string | null;
  total_files: number;
  indexed_files: number;
  skipped_files: string[];
  failed_files: string[];
  total_chunks: number;
  persisted_chunks: number;
  chunks?: unknown[];
}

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

  // GitHub connection and repository explorer state lives above the routes,
  // so navigating between pages does not discard the current session.
  githubRepos: GitHubRepository[];
  setGithubRepos: (repos: GitHubRepository[]) => void;
  githubUser: string;
  setGithubUser: (user: string) => void;
  tokenInput: string;
  setTokenInput: (token: string) => void;
  githubConnected: boolean;
  setGithubConnected: (connected: boolean) => void;
  fetchingRepos: boolean;
  setFetchingRepos: (fetching: boolean) => void;
  connecting: boolean;
  setConnecting: (connecting: boolean) => void;
  connectionError: string | null;
  setConnectionError: (error: string | null) => void;
  successMessage: string | null;
  setSuccessMessage: (message: string | null) => void;
  fetchingRepositoryId: number | null;
  setFetchingRepositoryId: (id: number | null) => void;
  fetchResult: FetchFilesResponse | null;
  setFetchResult: (result: FetchFilesResponse | null) => void;
  fetchError: string | null;
  setFetchError: (error: string | null) => void;
  selectedFile: RepositoryFile | null;
  setSelectedFile: (file: RepositoryFile | null) => void;
  fileSearch: string;
  setFileSearch: (query: string) => void;
  selectedGitHubRepo: GitHubRepository | null;
  setSelectedGitHubRepo: (repo: GitHubRepository | null) => void;
  indexingRepository: boolean;
  setIndexingRepository: (indexing: boolean) => void;
  indexError: string | null;
  setIndexError: (error: string | null) => void;
  indexResult: CodeIndexResponse | null;
  setIndexResult: (result: CodeIndexResponse | null) => void;
  selected: Repository | null;
  setSelected: (repository: Repository | null) => void;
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

  // GitHub state is intentionally in memory only. The PAT is never written
  // to localStorage, sessionStorage, or Supabase.
  const [githubRepos, setGithubRepos] = useState<GitHubRepository[]>([]);
  const [githubUser, setGithubUser] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [githubConnected, setGithubConnected] = useState(false);
  const [fetchingRepos, setFetchingRepos] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fetchingRepositoryId, setFetchingRepositoryId] = useState<number | null>(null);
  const [fetchResult, setFetchResult] = useState<FetchFilesResponse | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<RepositoryFile | null>(null);
  const [fileSearch, setFileSearch] = useState('');
  const [selectedGitHubRepo, setSelectedGitHubRepo] = useState<GitHubRepository | null>(null);
  const [indexingRepository, setIndexingRepository] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [indexResult, setIndexResult] = useState<CodeIndexResponse | null>(null);
  const [selected, setSelected] = useState<Repository | null>(null);

  // Load workspace data. Background refreshes do not unmount the current page.
  const load = useCallback(async (initialLoad = false) => {
    if (initialLoad) setLoading(true);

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
      if (initialLoad) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(true);
  }, [load]);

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
      addProject: (project) => setProjects((previous) => [project, ...previous]),
      patchProject: (id, patch) =>
        setProjects((previous) =>
          previous.map((project) =>
            project.id === id ? { ...project, ...patch } : project
          )
        ),
      removeProject: (id) =>
        setProjects((previous) => previous.filter((project) => project.id !== id)),
      patchFinding: (id, patch) =>
        setFindings((previous) =>
          previous.map((finding) =>
            finding.id === id ? { ...finding, ...patch } : finding
          )
        ),
      githubRepos,
      setGithubRepos,
      githubUser,
      setGithubUser,
      tokenInput,
      setTokenInput,
      githubConnected,
      setGithubConnected,
      fetchingRepos,
      setFetchingRepos,
      connecting,
      setConnecting,
      connectionError,
      setConnectionError,
      successMessage,
      setSuccessMessage,
      fetchingRepositoryId,
      setFetchingRepositoryId,
      fetchResult,
      setFetchResult,
      fetchError,
      setFetchError,
      selectedFile,
      setSelectedFile,
      fileSearch,
      setFileSearch,
      selectedGitHubRepo,
      setSelectedGitHubRepo,
      indexingRepository,
      setIndexingRepository,
      indexError,
      setIndexError,
      indexResult,
      setIndexResult,
      selected,
      setSelected,
    }),
    [
      projects, repositories, activity, findings, memory, status, loading,
      error, activeProjectId, refresh, githubRepos, githubUser, tokenInput,
      githubConnected, fetchingRepos, connecting, connectionError,
      successMessage, fetchingRepositoryId, fetchResult, fetchError,
      selectedFile, fileSearch, selectedGitHubRepo, indexingRepository,
      indexError, indexResult, selected,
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
