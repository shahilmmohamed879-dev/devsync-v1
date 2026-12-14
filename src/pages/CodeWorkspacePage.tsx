import { useEffect, useMemo, useState } from 'react';
import Editor from '@monaco-editor/react';

import {
  AlertCircle,
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  Cloud,
  Code2,
  File,
  FileCode,
  Files,
  Folder,
  FolderOpen,
  GitBranch,
  GitCommit,
  PanelBottom,
  RefreshCw,
  Search,
  Settings,
  Terminal,
  X,
} from 'lucide-react';

import {
  useWorkspace,
  type RepositoryFile,
} from '@/contexts/WorkspaceContext';

import {
  PageHeader,
  PageBody,
} from '@/components/layout/PageHeader';

type SidebarView = 'explorer' | 'search' | 'source-control';
type BottomView = 'problems' | 'output';

interface ExplorerEntry {
  type: 'folder' | 'file';
  path: string;
  name: string;
  depth: number;
  file?: RepositoryFile;
}

function getLanguage(path: string): string {
  const extension = path.split('.').pop()?.toLowerCase();

  const languages: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    py: 'python',
    json: 'json',
    html: 'html',
    css: 'css',
    scss: 'scss',
    md: 'markdown',
    yml: 'yaml',
    yaml: 'yaml',
    sql: 'sql',
    sh: 'shell',
    bash: 'shell',
    xml: 'xml',
    java: 'java',
    cpp: 'cpp',
    c: 'c',
    cs: 'csharp',
    go: 'go',
    rs: 'rust',
  };

  return languages[extension || ''] || 'plaintext';
}

function getFileName(path: string) {
  return path.split('/').pop() || path;
}

function buildExplorerEntries(
  files: RepositoryFile[],
  query: string,
): ExplorerEntry[] {
  const normalizedQuery = query.trim().toLowerCase();

  const matchingFiles = normalizedQuery
    ? files.filter((file) =>
        file.path.toLowerCase().includes(normalizedQuery),
      )
    : files;

  const entries = new Map<string, ExplorerEntry>();

  for (const file of matchingFiles) {
    const parts = file.path.split('/').filter(Boolean);

    for (let index = 0; index < parts.length - 1; index++) {
      const folderPath = parts.slice(0, index + 1).join('/');

      if (!entries.has(folderPath)) {
        entries.set(folderPath, {
          type: 'folder',
          path: folderPath,
          name: parts[index],
          depth: index,
        });
      }
    }

    entries.set(file.path, {
      type: 'file',
      path: file.path,
      name: parts[parts.length - 1] || file.path,
      depth: parts.length - 1,
      file,
    });
  }

  return Array.from(entries.values()).sort((a, b) => {
    const comparison = a.path.localeCompare(b.path);

    if (comparison === 0) {
      return a.type === 'folder' ? -1 : 1;
    }

    return comparison;
  });
}

export default function CodeWorkspacePage() {
  const {
    githubRepos,
    githubConnected,
    tokenInput,
    selectedGitHubRepo,
    setSelectedGitHubRepo,
    fetchResult,
    setFetchResult,
    fetchingRepositoryId,
    setFetchingRepositoryId,
    fetchError,
    setFetchError,
    selectedFile,
    setSelectedFile,
  } = useWorkspace();

  const [activePath, setActivePath] = useState<string | null>(null);
  const [openTabs, setOpenTabs] = useState<string[]>([]);

  const [modifiedFiles, setModifiedFiles] = useState<
    Record<string, string>
  >({});

  const [sidebarView, setSidebarView] =
    useState<SidebarView>('explorer');

  const [sidebarVisible, setSidebarVisible] = useState(true);

  const [bottomVisible, setBottomVisible] = useState(false);

  const [bottomView, setBottomView] =
    useState<BottomView>('problems');

  const [fileSearch, setFileSearch] = useState('');
  const [contentSearch, setContentSearch] = useState('');

  const [expandedFolders, setExpandedFolders] =
    useState<Set<string>>(new Set());

  const [workspaceError, setWorkspaceError] =
    useState<string | null>(null);

  const [outputMessages, setOutputMessages] = useState<string[]>([
    'DevSync CodeSpace initialized.',
    'Select a GitHub repository to begin.',
  ]);

  // IMPORTANT: Keep the files reference stable between renders.
  // Without useMemo, an empty array is recreated every render,
  // repeatedly triggering effects that depend on files.
  const files = useMemo(
    () => fetchResult?.files ?? [],
    [fetchResult],
  );

  const activeFile = useMemo(
    () => files.find((file) => file.path === activePath) ?? null,
    [files, activePath],
  );

  const displayedContent = activeFile
    ? modifiedFiles[activeFile.path] ?? activeFile.content
    : '';

  const modifiedCount = Object.keys(modifiedFiles).length;

  const explorerEntries = useMemo(
    () => buildExplorerEntries(files, fileSearch),
    [files, fileSearch],
  );

  const contentSearchResults = useMemo(() => {
    const query = contentSearch.trim().toLowerCase();

    if (!query) return [];

    return files
      .filter((file) => {
        const content =
          modifiedFiles[file.path] ?? file.content;

        return content.toLowerCase().includes(query);
      })
      .slice(0, 50);
  }, [files, contentSearch, modifiedFiles]);

  // Synchronize selected file with the active editor tab.
  useEffect(() => {
    if (
      selectedFile &&
      files.some((file) => file.path === selectedFile.path)
    ) {
      setActivePath(selectedFile.path);

      setOpenTabs((previous) =>
        previous.includes(selectedFile.path)
          ? previous
          : [...previous, selectedFile.path],
      );
    }
  }, [selectedFile, files]);

  // Expand repository folders when files are loaded.
  useEffect(() => {
    const folders = new Set<string>();

    for (const file of files) {
      const parts = file.path.split('/').filter(Boolean);

      for (let index = 0; index < parts.length - 1; index++) {
        folders.add(parts.slice(0, index + 1).join('/'));
      }
    }

    setExpandedFolders(folders);
  }, [files]);

  const addOutput = (message: string) => {
    setOutputMessages((previous) => [
      ...previous,
      `[${new Date().toLocaleTimeString()}] ${message}`,
    ]);
  };

  const isModified = (file: RepositoryFile) =>
    modifiedFiles[file.path] !== undefined;

  const selectRepository = (repoId: string) => {
    const repo = githubRepos.find(
      (item) => String(item.id) === repoId,
    );

    if (!repo) return;

    if (modifiedCount > 0) {
      const confirmed = window.confirm(
        'You have unsaved local changes. Switching repositories will discard them. Continue?',
      );

      if (!confirmed) return;
    }

    setSelectedGitHubRepo(repo);
    setFetchResult(null);
    setSelectedFile(null);

    setActivePath(null);
    setOpenTabs([]);
    setModifiedFiles({});

    setFileSearch('');
    setContentSearch('');

    setFetchError(null);
    setWorkspaceError(null);

    addOutput(`Selected repository: ${repo.full_name}`);
  };

  const fetchRepositoryFiles = async () => {
    if (!selectedGitHubRepo) {
      setWorkspaceError('Select a GitHub repository first.');
      return;
    }

    const token = tokenInput.trim();

    if (!token) {
      setWorkspaceError(
        'GitHub token is unavailable. Return to Repositories, reconnect GitHub, and try again.',
      );
      return;
    }

    const [owner, repoName] =
      selectedGitHubRepo.full_name.split('/');

    if (!owner || !repoName) {
      setWorkspaceError('Invalid GitHub repository.');
      return;
    }

    if (modifiedCount > 0) {
      const confirmed = window.confirm(
        'Reloading files will discard your unsaved local changes. Continue?',
      );

      if (!confirmed) return;
    }

    setFetchingRepositoryId(selectedGitHubRepo.id);
    setFetchError(null);
    setWorkspaceError(null);

    setFetchResult(null);
    setSelectedFile(null);

    setActivePath(null);
    setOpenTabs([]);
    setModifiedFiles({});

    addOutput(`Fetching files from ${selectedGitHubRepo.full_name}...`);

    try {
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
            repo: repoName,
            branch: selectedGitHubRepo.default_branch,
            max_files: 30,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === 'string'
            ? result.detail
            : 'Unable to fetch repository files.',
        );
      }

      setFetchResult(result);

      if (result.files?.length > 0) {
        setSelectedFile(result.files[0]);

        addOutput(
          `Successfully loaded ${result.files.length} files.`,
        );
      } else {
        setWorkspaceError(
          'No eligible source files were found.',
        );

        addOutput('No eligible source files were found.');
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Repository file fetching failed.';

      setWorkspaceError(message);
      addOutput(`Error: ${message}`);
    } finally {
      setFetchingRepositoryId(null);
    }
  };

  const openFile = (file: RepositoryFile) => {
    setActivePath(file.path);
    setSelectedFile(file);

    setOpenTabs((previous) =>
      previous.includes(file.path)
        ? previous
        : [...previous, file.path],
    );
  };

  const closeTab = (path: string) => {
    const remaining = openTabs.filter(
      (item) => item !== path,
    );

    setOpenTabs(remaining);

    if (activePath === path) {
      const nextPath =
        remaining[remaining.length - 1] ?? null;

      setActivePath(nextPath);

      const nextFile = files.find(
        (file) => file.path === nextPath,
      );

      setSelectedFile(nextFile ?? null);
    }
  };

  const handleEditorChange = (
    value: string | undefined,
  ) => {
    if (!activeFile || value === undefined) return;

    if (value === activeFile.content) {
      setModifiedFiles((previous) => {
        const next = { ...previous };
        delete next[activeFile.path];
        return next;
      });
    } else {
      setModifiedFiles((previous) => ({
        ...previous,
        [activeFile.path]: value,
      }));
    }
  };

  const toggleFolder = (path: string) => {
    setExpandedFolders((previous) => {
      const next = new Set(previous);

      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }

      return next;
    });
  };

  const isEntryVisible = (entry: ExplorerEntry) => {
    const parts = entry.path.split('/');

    for (let index = 1; index < parts.length; index++) {
      const parent = parts.slice(0, index).join('/');

      if (!expandedFolders.has(parent)) {
        return false;
      }
    }

    return true;
  };

  const switchSidebar = (view: SidebarView) => {
    if (sidebarView === view && sidebarVisible) {
      setSidebarVisible(false);
      return;
    }

    setSidebarView(view);
    setSidebarVisible(true);
  };

  const getFileIcon = (path: string) => {
    const extension = path.split('.').pop()?.toLowerCase();

    if (
      ['ts', 'tsx', 'js', 'jsx', 'py', 'java', 'cpp', 'c', 'go', 'rs'].includes(
        extension || '',
      )
    ) {
      return <FileCode size={14} />;
    }

    return <File size={14} />;
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="CodeSpace"
        description="A project-aware development environment powered by DevSync."
      />

      <PageBody>
        <div className="flex h-[calc(100vh-175px)] min-h-[560px] flex-col overflow-hidden rounded-lg border border-[#30363D] bg-[#0D1117] text-[#E6EDF3]">
          {/* Top toolbar */}
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-[#30363D] bg-[#161B22] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Code2
                size={17}
                className="shrink-0 text-[#7C9EFF]"
              />

              <span className="hidden text-xs font-semibold sm:block">
                DevSync
              </span>

              <span className="hidden text-[#484F58] sm:block">
                /
              </span>

              <select
                value={selectedGitHubRepo?.id ?? ''}
                onChange={(event) =>
                  selectRepository(event.target.value)
                }
                className="h-8 max-w-[230px] rounded-md border border-[#30363D] bg-[#0D1117] px-2 text-xs text-[#E6EDF3] outline-none focus:border-[#7C9EFF]"
              >
                <option value="">Select repository</option>

                {githubRepos.map((repo) => (
                  <option
                    key={repo.id}
                    value={repo.id}
                  >
                    {repo.full_name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void fetchRepositoryFiles()}
                disabled={
                  !selectedGitHubRepo ||
                  fetchingRepositoryId !== null
                }
                className="flex h-8 items-center gap-1.5 rounded-md bg-[#238636] px-3 text-xs font-medium text-white transition hover:bg-[#2EA043] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RefreshCw
                  size={13}
                  className={
                    fetchingRepositoryId !== null
                      ? 'animate-spin'
                      : ''
                  }
                />
                Load
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[#8B949E]">
              <span className="hidden items-center gap-1 sm:flex">
                <GitBranch size={13} />
                {selectedGitHubRepo?.default_branch || 'No branch'}
              </span>

              <span>{files.length} files</span>

              <button
                type="button"
                onClick={() => setBottomVisible(!bottomVisible)}
                title="Toggle bottom panel"
                className="rounded p-1.5 transition hover:bg-[#30363D] hover:text-white"
              >
                <PanelBottom size={15} />
              </button>
            </div>
          </div>

          {/* Error messages */}
          {(workspaceError || fetchError) && (
            <div className="flex items-center gap-2 border-b border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              <AlertCircle
                size={14}
                className="shrink-0"
              />

              <span>{workspaceError || fetchError}</span>

              <button
                type="button"
                onClick={() => {
                  setWorkspaceError(null);
                  setFetchError(null);
                }}
                className="ml-auto rounded p-1 hover:bg-red-500/10"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {/* Workspace body */}
          <div className="flex min-h-0 flex-1">
            {/* Activity bar */}
            <aside className="flex w-12 shrink-0 flex-col items-center border-r border-[#30363D] bg-[#0D1117] py-2">
              <button
                type="button"
                onClick={() => switchSidebar('explorer')}
                title="Explorer"
                className={`mb-2 flex h-11 w-full items-center justify-center border-l-2 transition ${
                  sidebarView === 'explorer' && sidebarVisible
                    ? 'border-[#7C9EFF] text-white'
                    : 'border-transparent text-[#8B949E] hover:text-white'
                }`}
              >
                <Files size={21} />
              </button>

              <button
                type="button"
                onClick={() => switchSidebar('search')}
                title="Search"
                className={`mb-2 flex h-11 w-full items-center justify-center border-l-2 transition ${
                  sidebarView === 'search' && sidebarVisible
                    ? 'border-[#7C9EFF] text-white'
                    : 'border-transparent text-[#8B949E] hover:text-white'
                }`}
              >
                <Search size={21} />
              </button>

              <button
                type="button"
                onClick={() => switchSidebar('source-control')}
                title="Source Control"
                className={`relative mb-2 flex h-11 w-full items-center justify-center border-l-2 transition ${
                  sidebarView === 'source-control' && sidebarVisible
                    ? 'border-[#7C9EFF] text-white'
                    : 'border-transparent text-[#8B949E] hover:text-white'
                }`}
              >
                <GitBranch size={21} />

                {modifiedCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#238636] px-1 text-[9px] text-white">
                    {modifiedCount}
                  </span>
                )}
              </button>

              <div className="mt-auto flex w-full flex-col items-center gap-2">
                <button
                  type="button"
                  title="Settings"
                  className="flex h-10 w-full items-center justify-center text-[#8B949E] transition hover:text-white"
                >
                  <Settings size={20} />
                </button>

                <div className="mb-1 flex h-7 w-7 items-center justify-center rounded-full border border-[#30363D] bg-[#161B22] text-[10px] font-semibold text-[#7C9EFF]">
                  DS
                </div>
              </div>
            </aside>

            {/* Sidebar */}
            {sidebarVisible && (
              <aside className="flex w-[250px] shrink-0 flex-col border-r border-[#30363D] bg-[#0D1117]">
                <div className="flex h-10 items-center justify-between border-b border-[#30363D] px-3">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#8B949E]">
                    {sidebarView === 'explorer'
                      ? 'Explorer'
                      : sidebarView === 'search'
                        ? 'Search'
                        : 'Source Control'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSidebarVisible(false)}
                    className="rounded p-1 text-[#8B949E] hover:bg-[#21262D] hover:text-white"
                    title="Close sidebar"
                  >
                    <X size={13} />
                  </button>
                </div>

                {/* Explorer */}
                {sidebarView === 'explorer' && (
                  <div className="flex min-h-0 flex-1 flex-col">
                    <div className="flex items-center justify-between px-3 py-3">
                      <span className="text-[10px] font-semibold uppercase text-[#8B949E]">
                        {selectedGitHubRepo?.name || 'Workspace'}
                      </span>

                      <button
                        type="button"
                        onClick={() => void fetchRepositoryFiles()}
                        disabled={
                          !selectedGitHubRepo ||
                          fetchingRepositoryId !== null
                        }
                        title="Refresh files"
                        className="text-[#8B949E] hover:text-white disabled:opacity-40"
                      >
                        <RefreshCw size={13} />
                      </button>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-3">
                      {!githubConnected ? (
                        <div className="px-3 py-6 text-center">
                          <Cloud
                            size={24}
                            className="mx-auto mb-2 text-[#484F58]"
                          />

                          <p className="text-xs text-[#8B949E]">
                            Connect GitHub in Repositories first.
                          </p>
                        </div>
                      ) : files.length === 0 ? (
                        <div className="px-3 py-6 text-center">
                          <Folder
                            size={24}
                            className="mx-auto mb-2 text-[#484F58]"
                          />

                          <p className="text-xs leading-5 text-[#8B949E]">
                            Select a repository and load its files.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          {explorerEntries
                            .filter(isEntryVisible)
                            .map((entry) => {
                              if (entry.type === 'folder') {
                                const expanded =
                                  expandedFolders.has(entry.path);

                                return (
                                  <button
                                    key={`folder-${entry.path}`}
                                    type="button"
                                    onClick={() =>
                                      toggleFolder(entry.path)
                                    }
                                    style={{
                                      paddingLeft: `${8 + entry.depth * 14}px`,
                                    }}
                                    className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-[11px] text-[#C9D1D9] hover:bg-[#161B22]"
                                  >
                                    {expanded ? (
                                      <ChevronDown size={13} />
                                    ) : (
                                      <ChevronRight size={13} />
                                    )}

                                    {expanded ? (
                                      <FolderOpen
                                        size={14}
                                        className="text-[#7C9EFF]"
                                      />
                                    ) : (
                                      <Folder
                                        size={14}
                                        className="text-[#7C9EFF]"
                                      />
                                    )}

                                    <span className="truncate">
                                      {entry.name}
                                    </span>
                                  </button>
                                );
                              }

                              const file = entry.file!;

                              return (
                                <button
                                  key={`file-${entry.path}`}
                                  type="button"
                                  onClick={() => openFile(file)}
                                  style={{
                                    paddingLeft: `${24 + entry.depth * 14}px`,
                                  }}
                                  className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] transition ${
                                    activePath === file.path
                                      ? 'bg-[#1F6FEB]/20 text-[#79C0FF]'
                                      : 'text-[#C9D1D9] hover:bg-[#161B22]'
                                  }`}
                                  title={file.path}
                                >
                                  <span className="shrink-0">
                                    {getFileIcon(file.path)}
                                  </span>

                                  <span className="min-w-0 flex-1 truncate">
                                    {entry.name}
                                  </span>

                                  {isModified(file) && (
                                    <Circle
                                      size={7}
                                      className="shrink-0 fill-[#E3B341] text-[#E3B341]"
                                    />
                                  )}
                                </button>
                              );
                            })}
                        </div>
                      )}
                    </div>

                    <div className="border-t border-[#30363D] px-3 py-2 text-[10px] text-[#8B949E]">
                      {files.length} files · {modifiedCount} modified
                    </div>
                  </div>
                )}

                {/* Search */}
                {sidebarView === 'search' && (
                  <div className="flex min-h-0 flex-1 flex-col p-3">
                    <label className="mb-2 text-[10px] font-semibold uppercase text-[#8B949E]">
                      Search in files
                    </label>

                    <div className="flex items-center gap-2 rounded border border-[#30363D] bg-[#161B22] px-2">
                      <Search size={13} className="text-[#8B949E]" />

                      <input
                        value={contentSearch}
                        onChange={(event) =>
                          setContentSearch(event.target.value)
                        }
                        placeholder="Search code..."
                        className="h-8 min-w-0 flex-1 bg-transparent text-xs text-[#E6EDF3] outline-none placeholder:text-[#6E7681]"
                      />
                    </div>

                    <div className="mt-3 flex-1 overflow-y-auto">
                      {!contentSearch.trim() ? (
                        <p className="py-4 text-xs leading-5 text-[#8B949E]">
                          Search across the contents of loaded repository files.
                        </p>
                      ) : contentSearchResults.length === 0 ? (
                        <p className="py-4 text-xs text-[#8B949E]">
                          No matching files found.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          <div className="mb-2 text-[10px] text-[#8B949E]">
                            {contentSearchResults.length} matching files
                          </div>

                          {contentSearchResults.map((file) => (
                            <button
                              key={file.path}
                              type="button"
                              onClick={() => openFile(file)}
                              className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-[11px] text-[#C9D1D9] hover:bg-[#161B22]"
                            >
                              {getFileIcon(file.path)}

                              <span className="min-w-0 flex-1 truncate">
                                {file.path}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Source Control */}
                {sidebarView === 'source-control' && (
                  <div className="flex min-h-0 flex-1 flex-col p-3">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase text-[#8B949E]">
                        Changes
                      </span>

                      <span className="rounded bg-[#21262D] px-2 py-0.5 text-[10px] text-[#C9D1D9]">
                        {modifiedCount}
                      </span>
                    </div>

                    {modifiedCount === 0 ? (
                      <div className="py-6 text-center">
                        <Check
                          size={24}
                          className="mx-auto mb-2 text-[#3FB950]"
                        />

                        <p className="text-xs text-[#8B949E]">
                          No local changes.
                        </p>
                      </div>
                    ) : (
                      <div className="flex-1 space-y-1 overflow-y-auto">
                        {Object.keys(modifiedFiles).map((path) => (
                          <button
                            key={path}
                            type="button"
                            onClick={() => {
                              const file = files.find(
                                (item) => item.path === path,
                              );

                              if (file) openFile(file);
                            }}
                            className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-[11px] text-[#E3B341] hover:bg-[#161B22]"
                          >
                            {getFileIcon(path)}

                            <span className="min-w-0 flex-1 truncate">
                              {getFileName(path)}
                            </span>

                            <span className="text-[10px]">M</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-auto border-t border-[#30363D] pt-3">
                      <p className="mb-2 text-[11px] leading-5 text-[#8B949E]">
                        These changes currently exist only in this browser session.
                        GitHub commit and push integration is the next milestone.
                      </p>

                      <button
                        type="button"
                        disabled
                        className="flex w-full items-center justify-center gap-2 rounded bg-[#21262D] px-3 py-2 text-xs text-[#8B949E] opacity-60"
                        title="GitHub commit integration will be implemented next"
                      >
                        <GitCommit size={14} />
                        Commit to GitHub
                      </button>
                    </div>
                  </div>
                )}
              </aside>
            )}

            {/* Editor area */}
            <main className="flex min-w-0 flex-1 flex-col bg-[#0D1117]">
              {/* Breadcrumb */}
              <div className="flex h-8 shrink-0 items-center gap-2 border-b border-[#30363D] px-3 text-[10px] text-[#8B949E]">
                {activeFile ? (
                  <>
                    <span>{selectedGitHubRepo?.name || 'Workspace'}</span>

                    <ChevronRight size={12} />

                    <span className="truncate text-[#C9D1D9]">
                      {activeFile.path}
                    </span>
                  </>
                ) : (
                  <span>Welcome to DevSync CodeSpace</span>
                )}
              </div>

              {/* Tabs */}
              <div className="flex min-h-10 shrink-0 items-stretch overflow-x-auto border-b border-[#30363D] bg-[#161B22]">
                {openTabs.map((path) => {
                  const file = files.find(
                    (item) => item.path === path,
                  );

                  if (!file) return null;

                  return (
                    <div
                      key={path}
                      className={`group flex shrink-0 items-center gap-2 border-r border-[#30363D] px-3 text-[11px] ${
                        activePath === path
                          ? 'border-t-2 border-t-[#7C9EFF] bg-[#0D1117] text-[#E6EDF3]'
                          : 'border-t-2 border-t-transparent text-[#8B949E] hover:bg-[#1C2128]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openFile(file)}
                        className="flex items-center gap-2"
                      >
                        {getFileIcon(path)}

                        <span>{getFileName(path)}</span>
                      </button>

                      {isModified(file) ? (
                        <Circle
                          size={8}
                          className="fill-[#E3B341] text-[#E3B341]"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => closeTab(path)}
                          className="rounded p-0.5 opacity-0 transition hover:bg-[#30363D] group-hover:opacity-100"
                          aria-label={`Close ${getFileName(path)}`}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}

                {openTabs.length > 0 && (
                  <div className="ml-auto flex items-center px-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (modifiedCount > 0) {
                          const confirmed = window.confirm(
                            'Close all tabs? Unsaved changes will be discarded.',
                          );

                          if (!confirmed) return;
                        }

                        setOpenTabs([]);
                        setActivePath(null);
                        setSelectedFile(null);
                        setModifiedFiles({});
                      }}
                      title="Close all tabs and discard local changes"
                      className="rounded p-1 text-[#8B949E] hover:bg-[#30363D] hover:text-white"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
              </div>

              {/* Editor */}
              <div className="min-h-0 flex-1">
                {activeFile ? (
                  <Editor
                    key={activeFile.path}
                    height="100%"
                    language={getLanguage(activeFile.path)}
                    value={displayedContent}
                    onChange={handleEditorChange}
                    theme="vs-dark"
                    options={{
                      minimap: {
                        enabled: true,
                      },
                      fontSize: 13,
                      fontFamily: 'Consolas, monospace',
                      automaticLayout: true,
                      scrollBeyondLastLine: false,
                      wordWrap: 'on',
                      padding: {
                        top: 14,
                      },
                      tabSize: 2,
                      renderWhitespace: 'selection',
                      smoothScrolling: true,
                      cursorBlinking: 'smooth',
                      cursorSmoothCaretAnimation: 'on',
                      bracketPairColorization: {
                        enabled: true,
                      },
                      guides: {
                        indentation: true,
                        bracketPairs: true,
                      },
                      suggestOnTriggerCharacters: true,
                      quickSuggestions: true,
                      formatOnPaste: true,
                      formatOnType: true,
                      readOnly: false,
                    }}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                    <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#30363D] bg-[#161B22]">
                      <Code2
                        size={30}
                        className="text-[#7C9EFF]"
                      />
                    </div>

                    <h3 className="text-lg font-semibold text-[#E6EDF3]">
                      DevSync CodeSpace
                    </h3>

                    <p className="mt-2 max-w-sm text-xs leading-6 text-[#8B949E]">
                      Your project-aware coding environment. Select a
                      repository, load its files and open a file to start
                      coding.
                    </p>

                    <div className="mt-6 grid gap-2 text-left text-xs text-[#8B949E]">
                      <div className="flex items-center gap-2">
                        <Files size={14} />
                        Explore repository files
                      </div>

                      <div className="flex items-center gap-2">
                        <Search size={14} />
                        Search across loaded source code
                      </div>

                      <div className="flex items-center gap-2">
                        <GitBranch size={14} />
                        Track local code changes
                      </div>
                    </div>

                    {!selectedGitHubRepo && (
                      <p className="mt-6 rounded-md border border-[#30363D] bg-[#161B22] px-4 py-2 text-[11px] text-[#8B949E]">
                        Select a repository from the toolbar to begin.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom panel */}
              {bottomVisible && (
                <div className="flex h-48 shrink-0 flex-col border-t border-[#30363D] bg-[#0D1117]">
                  <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#30363D] px-3">
                    <div className="flex h-full items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setBottomView('problems')}
                        className={`flex h-full items-center border-b-2 text-[10px] font-semibold uppercase ${
                          bottomView === 'problems'
                            ? 'border-[#7C9EFF] text-white'
                            : 'border-transparent text-[#8B949E]'
                        }`}
                      >
                        <Bug size={12} className="mr-1.5" />
                        Problems
                      </button>

                      <button
                        type="button"
                        onClick={() => setBottomView('output')}
                        className={`flex h-full items-center border-b-2 text-[10px] font-semibold uppercase ${
                          bottomView === 'output'
                            ? 'border-[#7C9EFF] text-white'
                            : 'border-transparent text-[#8B949E]'
                        }`}
                      >
                        <Terminal size={12} className="mr-1.5" />
                        Output
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setBottomVisible(false)}
                      className="rounded p-1 text-[#8B949E] hover:bg-[#30363D] hover:text-white"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto p-3">
                    {bottomView === 'problems' ? (
                      <div className="flex items-center gap-2 text-xs text-[#8B949E]">
                        <AlertCircle size={14} />

                        No diagnostics available yet. Language-server
                        integration will be added in a later milestone.
                      </div>
                    ) : (
                      <div className="space-y-1 font-mono text-[11px] text-[#8B949E]">
                        {outputMessages.map((message, index) => (
                          <div key={`${index}-${message}`}>
                            {message}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Status bar */}
              <div className="flex h-7 shrink-0 items-center justify-between bg-[#1F6FEB] px-3 text-[10px] text-white">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex items-center gap-1">
                    <GitBranch size={11} />
                    {selectedGitHubRepo?.default_branch || 'No branch'}
                  </span>

                  <span className="hidden sm:inline">
                    {selectedGitHubRepo?.full_name || 'No repository'}
                  </span>

                  {modifiedCount > 0 && (
                    <span className="flex items-center gap-1">
                      <Circle
                        size={7}
                        className="fill-white"
                      />
                      {modifiedCount} modified
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {activeFile && (
                    <>
                      <span>{getLanguage(activeFile.path)}</span>
                      <span>UTF-8</span>
                      <span>Spaces: 2</span>
                    </>
                  )}

                  <span className="hidden sm:inline">
                    DevSync CodeSpace
                  </span>
                </div>
              </div>
            </main>
          </div>
        </div>
      </PageBody>
    </div>
  );
}