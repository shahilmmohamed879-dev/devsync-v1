import {
  Cloud,
  GitBranch,
  GitCommitHorizontal,
  RefreshCw,
  ExternalLink,
  Lock,
  Globe,
  FileCode,
  Folder,
  Search,
  X,
  Download,
  Layers,
} from 'lucide-react';

import { useEffect, useMemo } from 'react';

import {
  useWorkspace,
  type GitHubRepository,
  type GitHubResponse,
  type RepositoryFile,
  type FetchFilesResponse,
  type CodeIndexResponse,
} from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel, EmptyState } from '@/components/common/Panel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { relativeTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { syncGitHubRepositories } from '@/lib/dataService';
import type { Repository } from '@/types';

type StoredRepository = Repository & {
  github_id?: number;
  html_url?: string;
  is_private?: boolean;
  github_updated_at?: string;
};

const STATUS_VARIANT: Record<
  Repository['status'],
  'success' | 'warning' | 'error'
> = {
  connected: 'success',
  syncing: 'warning',
  error: 'error',
};

export default function RepositoriesPage() {
  const {
    repositories,
    projects,
    activeProject,
    loading,
    refresh,
    selected,
    setSelected,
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
  } = useWorkspace();

  // Restore previously synchronized repositories from Supabase.
  useEffect(() => {
    if (loading) return;

    const syncedRepos = repositories.filter(
      (repo) => repo.provider?.toLowerCase() === 'github'
    ) as StoredRepository[];

    if (syncedRepos.length > 0) {
      setGithubConnected(true);

      setGithubRepos(
        syncedRepos
          .filter((repo) => repo.github_id && repo.html_url)
          .map((repo) => ({
            id: repo.github_id!,
            name: repo.name.split('/').pop() || repo.name,
            full_name: repo.name,
            description: null,
            html_url: repo.html_url!,
            private: repo.is_private ?? false,
            language: repo.language || null,
            default_branch: repo.default_branch,
            updated_at: repo.github_updated_at || repo.last_commit_at,
          }))
      );
    }
  }, [repositories, loading]);

  const visible = activeProject
    ? repositories.filter((repo) => repo.project_id === activeProject.id)
    : repositories;

  const projectFor = (repository: Repository) =>
    projects.find((project) => project.id === repository.project_id);

  // GitHub connection and repository synchronization.
  const handleConnectGitHub = async () => {
    const token = tokenInput.trim();

    if (!token) {
      setConnectionError('Enter your GitHub Personal Access Token.');
      return;
    }

    setConnecting(true);
    setFetchingRepos(true);
    setConnectionError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch(
        'http://localhost:8000/api/github/connect',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === 'string'
            ? result.detail
            : 'GitHub connection failed.'
        );
      }

      const data: GitHubResponse = result;

      setGithubRepos(data.repositories);
      setGithubUser(data.user.login);
      setGithubConnected(true);

      // Keep PAT in React memory for repository file fetching.
      // It is not saved in localStorage or Supabase.

      setSuccessMessage(
        `GitHub connected successfully as ${data.user.login}.`
      );

      try {
        await syncGitHubRepositories(data.repositories);
        await refresh();

        setSuccessMessage(
          `GitHub connected. ${data.repositories.length} repositories synchronized successfully.`
        );
      } catch (syncError) {
        console.error('SUPABASE SYNC ERROR:', syncError);

        setConnectionError(
          `GitHub connected, but repository synchronization failed: ${
            syncError instanceof Error
              ? syncError.message
              : 'Unknown Supabase error'
          }`
        );
      }
    } catch (error) {
      console.error('GITHUB CONNECTION ERROR:', error);

      setConnectionError(
        error instanceof Error
          ? error.message
          : 'Unable to connect to GitHub.'
      );
    } finally {
      setConnecting(false);
      setFetchingRepos(false);
    }
  };

  // Refresh repository data from Supabase.
  const handleRefresh = async () => {
    setFetchingRepos(true);
    setConnectionError(null);
    setSuccessMessage(null);

    try {
      await refresh();
      setSuccessMessage('Repositories refreshed successfully.');
    } catch (error) {
      setConnectionError(
        error instanceof Error
          ? error.message
          : 'Unable to refresh repositories.'
      );
    } finally {
      setFetchingRepos(false);
    }
  };

  // Fetch source files from a selected GitHub repository.
  const handleFetchFiles = async (repo: GitHubRepository) => {
    const token = tokenInput.trim();

    if (!token) {
      setFetchError(
        'Your GitHub token is not available in this session. Enter your PAT and click Reconnect and Sync before fetching files.'
      );
      return;
    }

    setFetchingRepositoryId(repo.id);
    setFetchError(null);
    setFetchResult(null);
    setSelectedFile(null);
    setFileSearch('');
    setSelectedGitHubRepo(repo);
    setIndexError(null);
    setIndexResult(null);

    try {
      const [owner, repositoryName] = repo.full_name.split('/');

      if (!owner || !repositoryName) {
        throw new Error('Invalid GitHub repository name.');
      }

      const response = await fetch(
        'http://localhost:8000/api/github/repository/files',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            token,
            owner,
            repo: repositoryName,
            branch: repo.default_branch,
            max_files: 30,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === 'string'
            ? result.detail
            : 'Unable to fetch repository files.'
        );
      }

      const data: FetchFilesResponse = result;

      setFetchResult(data);

      if (data.files.length > 0) {
        setSelectedFile(data.files[0]);
      }
    } catch (error) {
      console.error('REPOSITORY FILE FETCH ERROR:', error);

      setFetchError(
        error instanceof Error
          ? error.message
          : 'Unable to fetch repository files.'
      );
    } finally {
      setFetchingRepositoryId(null);
    }
  };

  // Send the fetched source files to the FastAPI code-indexing engine.
  const handleIndexRepository = async () => {
    if (!fetchResult || !selectedGitHubRepo) {
      setIndexError('Fetch repository files before starting code indexing.');
      return;
    }

    const storedRepository = repositories.find(
      (repository) =>
        (repository as StoredRepository).github_id === selectedGitHubRepo.id
    );

    if (!storedRepository) {
      setIndexError(
        'This GitHub repository is not synchronized with DevSync. Reconnect and Sync GitHub, then fetch its files again.'
      );
      return;
    }

    if (fetchResult.files.length === 0) {
      setIndexError('No source files are available to index.');
      return;
    }

    setIndexingRepository(true);
    setIndexError(null);
    setIndexResult(null);

    try {
      const response = await fetch('http://localhost:8000/api/code/index', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repository_id: storedRepository.id,
          branch: fetchResult.branch,
          files: fetchResult.files.map((file) => ({
            path: file.path,
            content: file.content,
            sha: file.sha,
            size: file.size,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === 'string'
            ? result.detail
            : 'Code indexing failed. Check the FastAPI logs for details.'
        );
      }

      setIndexResult(result as CodeIndexResponse);
    } catch (error) {
      console.error('CODE INDEXING ERROR:', error);
      setIndexError(
        error instanceof Error
          ? error.message
          : 'Unable to index this repository.'
      );
    } finally {
      setIndexingRepository(false);
    }
  };

  // Filter fetched files by their path.
  const filteredFiles = useMemo(() => {
    if (!fetchResult) return [];

    const query = fileSearch.trim().toLowerCase();

    if (!query) return fetchResult.files;

    return fetchResult.files.filter((file) =>
      file.path.toLowerCase().includes(query)
    );
  }, [fetchResult, fileSearch]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div>
      <PageHeader
        title="Repositories"
        description={
          activeProject
            ? `Repositories linked to ${activeProject.name}`
            : 'Manage and explore your GitHub repositories'
        }
        actions={
          <button
            onClick={handleRefresh}
            disabled={fetchingRepos || loading}
            className="flex h-7 items-center gap-1.5 rounded-sm border border-border bg-surface px-2.5 text-[12px] text-secondary-foreground hover:bg-elevated disabled:opacity-50"
          >
            <RefreshCw
              className={cn(
                'h-3.5 w-3.5',
                fetchingRepos && 'animate-spin'
              )}
            />
            Refresh
          </button>
        }
      />

      <PageBody>
        {/* GitHub connection */}
        <Panel title="GitHub connection" bodyClassName="p-3">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                GitHub Personal Access Token
              </label>

              <input
                type="password"
                value={tokenInput}
                onChange={(event) => setTokenInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !connecting) {
                    void handleConnectGitHub();
                  }
                }}
                placeholder="Paste your GitHub token"
                autoComplete="off"
                className="h-9 w-full rounded-sm border border-border bg-background px-3 text-[12px] text-foreground outline-none placeholder:text-muted-foreground focus:border-accent"
              />

              <p className="text-[10px] text-muted-foreground">
                Your token is held temporarily in application memory for
                repository fetching. It is not stored in Supabase or
                browser storage and is lost when this page is refreshed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleConnectGitHub}
                disabled={connecting || !tokenInput.trim()}
                className="flex h-8 items-center gap-1.5 rounded-sm bg-accent px-3 text-[12px] font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {connecting ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Cloud className="h-3.5 w-3.5" />
                )}

                {connecting
                  ? 'Synchronizing...'
                  : githubConnected
                    ? 'Reconnect and Sync'
                    : 'Connect GitHub'}
              </button>

              {githubConnected && (
                <span className="text-[11px] text-green-400">
                  {githubUser
                    ? `Connected as ${githubUser}`
                    : 'GitHub repositories previously synchronized'}
                </span>
              )}
            </div>
          </div>
        </Panel>

        {/* Connection errors */}
        {connectionError && (
          <div className="mt-4 rounded-sm border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-400">
            {connectionError}
          </div>
        )}

        {/* Connection success */}
        {successMessage && (
          <div className="mt-4 rounded-sm border border-green-500/30 bg-green-500/10 px-3 py-2 text-[12px] text-green-400">
            {successMessage}
          </div>
        )}

        {/* GitHub repositories */}
        <div className="mt-5">
          <Panel
            title="GitHub repositories"
            action={
              <span className="text-[10px] text-muted-foreground">
                {githubRepos.length} repositories
              </span>
            }
            bodyClassName="overflow-x-auto"
          >
            {!githubConnected ? (
              <EmptyState
                icon={Cloud}
                title="GitHub not connected"
                description="Connect your GitHub account using a Personal Access Token to fetch your repositories."
              />
            ) : githubRepos.length === 0 ? (
              <EmptyState
                icon={GitBranch}
                title="No GitHub repositories found"
                description="No synchronized GitHub repositories are currently available."
              />
            ) : (
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Repository</th>
                    <th className="px-3 py-2 font-medium">Visibility</th>
                    <th className="px-3 py-2 font-medium">Language</th>
                    <th className="hidden px-3 py-2 font-medium sm:table-cell">
                      Default branch
                    </th>
                    <th className="px-3 py-2 font-medium">Updated</th>
                    <th className="px-3 py-2 font-medium">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {githubRepos.map((repo) => (
                    <tr
                      key={repo.id}
                      className="border-b border-border/60 last:border-0 hover:bg-elevated"
                    >
                      <td className="px-3 py-3">
                        <div className="font-medium text-foreground">
                          {repo.full_name}
                        </div>

                        <p className="mt-0.5 max-w-[300px] truncate text-[11px] text-muted-foreground">
                          {repo.description || 'No description provided'}
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        <StatusBadge variant="muted">
                          <span className="flex items-center gap-1">
                            {repo.private ? (
                              <Lock className="h-3 w-3" />
                            ) : (
                              <Globe className="h-3 w-3" />
                            )}
                            {repo.private ? 'Private' : 'Public'}
                          </span>
                        </StatusBadge>
                      </td>

                      <td className="px-3 py-3 text-secondary-foreground">
                        {repo.language || 'â€”'}
                      </td>

                      <td className="hidden px-3 py-3 font-mono text-[11px] text-secondary-foreground sm:table-cell">
                        {repo.default_branch}
                      </td>

                      <td className="px-3 py-3 text-muted-foreground">
                        {relativeTime(repo.updated_at)}
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-col items-start gap-2">
                          <button
                            onClick={() => void handleFetchFiles(repo)}
                            disabled={fetchingRepositoryId !== null}
                            className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-sm bg-accent px-2.5 text-[11px] font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {fetchingRepositoryId === repo.id ? (
                              <RefreshCw className="h-3 w-3 animate-spin" />
                            ) : (
                              <Download className="h-3 w-3" />
                            )}

                            {fetchingRepositoryId === repo.id
                              ? 'Fetching...'
                              : 'Fetch Files'}
                          </button>

                          <a
                            href={repo.html_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-accent hover:underline"
                          >
                            Open GitHub <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {/* File fetching error */}
        {fetchError && (
          <div className="mt-5 flex items-start justify-between gap-3 rounded-sm border border-red-500/30 bg-red-500/10 px-3 py-3 text-[12px] text-red-400">
            <p>{fetchError}</p>

            <button
              onClick={() => setFetchError(null)}
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Fetched repository files */}
        {fetchResult && (
          <div className="mt-5">
            <Panel
              title={`Fetched files â€” ${fetchResult.repository}`}
              action={
                <button
                  onClick={() => {
                    setFetchResult(null);
                    setSelectedFile(null);
                    setFileSearch('');
                  }}
                  className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                  Close
                </button>
              }
              bodyClassName="p-3"
            >
              {/* Fetch statistics */}
              <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  {
                    label: 'Total files',
                    value: fetchResult.total_tree_entries,
                  },
                  {
                    label: 'Eligible files',
                    value: fetchResult.eligible_files,
                  },
                  {
                    label: 'Fetched files',
                    value: fetchResult.fetched_files,
                  },
                  {
                    label: 'Skipped files',
                    value: fetchResult.skipped_files,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-sm border border-border bg-background p-3"
                  >
                    <p className="text-[10px] text-muted-foreground">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xl font-semibold text-foreground">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[11px] text-muted-foreground">
                  Index fetched source files into DevSync project intelligence.
                </div>

                <button
                  onClick={() => void handleIndexRepository()}
                  disabled={indexingRepository || fetchingRepositoryId !== null || fetchResult.files.length === 0}
                  className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-accent px-3 text-[11px] font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {indexingRepository ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Layers className="h-3.5 w-3.5" />
                  )}
                  {indexingRepository ? 'Indexing repository...' : 'Index Repository'}
                </button>
              </div>

              {indexError && (
                <div className="mb-4 rounded-sm border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-400">
                  {indexError}
                </div>
              )}

              {indexResult && (
                <div className="mb-4 rounded-sm border border-green-500/30 bg-green-500/5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-medium text-green-400">
                      Repository indexing completed
                    </p>
                    {indexResult.job_id && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        Job {indexResult.job_id}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { label: 'Indexed files', value: indexResult.indexed_files },
                      { label: 'Total chunks', value: indexResult.total_chunks },
                      { label: 'Persisted chunks', value: indexResult.persisted_chunks },
                      { label: 'Failed files', value: indexResult.failed_files.length },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-sm border border-border bg-background p-2.5"
                      >
                        <p className="text-[10px] text-muted-foreground">
                          {item.label}
                        </p>
                        <p className="mt-1 text-lg font-semibold text-foreground">
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {indexResult.skipped_files.length > 0 && (
                    <p className="mt-2 text-[10px] text-yellow-400">
                      Skipped files: {indexResult.skipped_files.length}
                    </p>
                  )}

                  {indexResult.failed_files.length > 0 && (
                    <div className="mt-2 text-[10px] text-red-400">
                      Failed files: {indexResult.failed_files.join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div className="mb-4 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                <span>
                  Branch:{' '}
                  <span className="font-mono text-secondary-foreground">
                    {fetchResult.branch}
                  </span>
                </span>

                <span>
                  Content:{' '}
                  <span className="text-secondary-foreground">
                    {formatBytes(fetchResult.total_content_bytes)}
                  </span>
                </span>

                {fetchResult.tree_truncated && (
                  <span className="text-yellow-400">
                    GitHub returned a truncated file tree.
                  </span>
                )}
              </div>

              {/* File explorer and preview */}
              <div className="grid min-h-[420px] grid-cols-1 overflow-hidden rounded-sm border border-border lg:grid-cols-[280px_minmax(0,1fr)]">
                {/* File list */}
                <div className="flex min-h-[300px] flex-col border-b border-border bg-background lg:border-b-0 lg:border-r">
                  <div className="border-b border-border p-2">
                    <div className="flex h-8 items-center gap-2 rounded-sm border border-border bg-surface px-2">
                      <Search className="h-3.5 w-3.5 text-muted-foreground" />

                      <input
                        value={fileSearch}
                        onChange={(event) => setFileSearch(event.target.value)}
                        placeholder="Search files..."
                        className="min-w-0 flex-1 bg-transparent text-[11px] text-foreground outline-none placeholder:text-muted-foreground"
                      />

                      {fileSearch && (
                        <button
                          onClick={() => setFileSearch('')}
                          aria-label="Clear search"
                        >
                          <X className="h-3 w-3 text-muted-foreground" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto">
                    <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Folder className="h-3 w-3" />
                      Repository files
                      <span className="ml-auto">
                        {filteredFiles.length}
                      </span>
                    </div>

                    {filteredFiles.length === 0 ? (
                      <p className="px-3 py-6 text-center text-[11px] text-muted-foreground">
                        No matching files found.
                      </p>
                    ) : (
                      filteredFiles.map((file) => (
                        <button
                          key={file.path}
                          onClick={() => setSelectedFile(file)}
                          className={cn(
                            'flex w-full items-center gap-2 border-b border-border/40 px-3 py-2 text-left text-[11px] transition-colors hover:bg-elevated',
                            selectedFile?.path === file.path && 'bg-elevated text-accent'
                          )}
                        >
                          <FileCode className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />

                          <span className="min-w-0 flex-1 truncate font-mono">
                            {file.path}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Source preview */}
                <div className="flex min-h-[300px] min-w-0 flex-col bg-[#0A0C0F]">
                  {selectedFile ? (
                    <>
                      <div className="flex min-h-10 items-center justify-between gap-2 border-b border-border px-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileCode className="h-3.5 w-3.5 shrink-0 text-accent" />

                          <span className="truncate font-mono text-[11px] text-secondary-foreground">
                            {selectedFile.path}
                          </span>
                        </div>

                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatBytes(selectedFile.size)}
                        </span>
                      </div>

                      <pre className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-[#C9D1D9]">
                        <code>{selectedFile.content}</code>
                      </pre>
                    </>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
                      <FileCode className="h-7 w-7 opacity-40" />
                      <p className="text-[12px]">
                        Select a file to preview its source code.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* Connected DevSync repositories */}
        <div className="mt-5">
          <Panel
            title="Connected DevSync repositories"
            bodyClassName="overflow-x-auto"
          >
            {loading ? (
              <div className="px-3 py-8 text-center text-[12px] text-muted-foreground">
                Loading repositories...
              </div>
            ) : visible.length === 0 ? (
              <EmptyState
                icon={GitBranch}
                title="No linked repositories"
                description="Your synchronized GitHub repositories will appear here."
              />
            ) : (
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Repository</th>
                    <th className="hidden px-3 py-2 font-medium md:table-cell">
                      Project
                    </th>
                    <th className="px-3 py-2 font-medium">Language</th>
                    <th className="hidden px-3 py-2 font-medium sm:table-cell">
                      Default branch
                    </th>
                    <th className="px-3 py-2 font-medium">Last activity</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {visible.map((repository) => (
                    <tr
                      key={repository.id}
                      onClick={() => setSelected(repository)}
                      className={cn(
                        'cursor-pointer border-b border-border/60 last:border-0 transition-colors hover:bg-elevated',
                        selected?.id === repository.id && 'bg-elevated'
                      )}
                    >
                      <td className="px-3 py-2.5 font-medium text-foreground">
                        {repository.name}
                      </td>

                      <td className="hidden px-3 py-2.5 text-muted-foreground md:table-cell">
                        {projectFor(repository)?.name ?? 'â€”'}
                      </td>

                      <td className="px-3 py-2.5">
                        <StatusBadge variant="muted">
                          {repository.language || 'â€”'}
                        </StatusBadge>
                      </td>

                      <td className="hidden px-3 py-2.5 font-mono text-[11px] text-secondary-foreground sm:table-cell">
                        {repository.default_branch}
                      </td>

                      <td className="max-w-[260px] px-3 py-2.5">
                        <p className="truncate text-secondary-foreground">
                          {repository.last_commit_message}
                        </p>

                        <p className="text-[10px] text-muted-foreground">
                          {relativeTime(repository.last_commit_at)}
                        </p>
                      </td>

                      <td className="px-3 py-2.5">
                        <StatusBadge variant={STATUS_VARIANT[repository.status]}>
                          {repository.status === 'syncing' && (
                            <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                          )}

                          {repository.status}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        {/* Repository details */}
        {selected && (
          <div className="mt-5">
            <Panel
              title={`Repository details â€” ${selected.name}`}
              action={
                <button
                  onClick={() => setSelected(null)}
                  className="text-[11px] text-muted-foreground hover:text-secondary-foreground"
                >
                  Close
                </button>
              }
              bodyClassName="divide-y divide-border/60"
            >
              <div className="flex items-center gap-3 px-3 py-3">
                <GitCommitHorizontal className="h-3.5 w-3.5 text-muted-foreground" />

                <div>
                  <p className="font-mono text-[12px] text-foreground">
                    {selected.last_commit_message}
                  </p>

                  <p className="font-mono text-[10px] text-muted-foreground">
                    {selected.default_branch} Â· repository activity
                  </p>
                </div>

                <span className="ml-auto text-[11px] text-muted-foreground">
                  {relativeTime(selected.last_commit_at)}
                </span>
              </div>

              <p className="px-3 py-2 text-[11px] text-muted-foreground">
                Live commit history will be added in the next integration
                milestone.
              </p>
            </Panel>
          </div>
        )}
      </PageBody>
    </div>
  );
}
