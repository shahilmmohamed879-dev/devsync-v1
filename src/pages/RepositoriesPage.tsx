import {
Cloud,
GitBranch,
GitCommitHorizontal,
RefreshCw,
ExternalLink,
Lock,
Globe,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel, EmptyState } from '@/components/common/Panel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { relativeTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { supabase } from '@/lib/supabaseClient';
import type { Repository } from '@/types';

interface GitHubRepository {
id: number;
name: string;
full_name: string;
description: string | null;
html_url: string;
private: boolean;
language: string | null;
default_branch: string;
updated_at: string;
pushed_at: string | null;
}

const STATUS_VARIANT: Record\<Repository['status'], 'success' | 'warning' | 'error'> = {
connected: 'success',
syncing: 'warning',
error: 'error',
};

export default function RepositoriesPage() {
const { repositories, projects, activeProject, loading } = useWorkspace();

const [selected, setSelected] = useState\<Repository | null>(null);
const [connecting, setConnecting] = useState(false);
const [fetching, setFetching] = useState(false);
const [githubRepos, setGithubRepos] = useState\<GitHubRepository[]>([]);
const [connectionError, setConnectionError] = useState\<string | null>(null);
const [githubConnected, setGithubConnected] = useState(false);

const visible = activeProject
? repositories.filter((r) => r.project_id === activeProject.id)
: repositories;

const projectFor = (r: Repository) =>
projects.find((p) => p.id === r.project_id);

// Fetch repositories from GitHub using the OAuth provider token.
const fetchGitHubRepositories = async (providerToken?: string | null) => {
if (!providerToken) {
setGithubConnected(false);
return;
}

```
setFetching(true);
setConnectionError(null);

try {
  const response = await fetch(
    'https://api.github.com/user/repos?per_page=100&sort=updated&direction=desc',
    {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${providerToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
  );

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('GitHub authorization expired. Please reconnect your account.');
    }
    if (response.status === 403) {
      throw new Error('GitHub API rate limit reached or repository permissions are insufficient.');
    }
    throw new Error(`GitHub API error: ${response.status}`);
  }

  const data: GitHubRepository[] = await response.json();

  setGithubRepos(data);
  setGithubConnected(true);
} catch (error) {
  setConnectionError(
    error instanceof Error ? error.message : 'Unable to fetch GitHub repositories.',
  );
} finally {
  setFetching(false);
}
```

};

// Check the current Supabase session when the page loads.
useEffect(() => {
if (!supabase) return;

```
let mounted = true;

const checkSession = async () => {
  const { data, error } = await supabase.auth.getSession();

  if (!mounted || error) return;

  const token = data.session?.provider_token;

  if (token) {
    await fetchGitHubRepositories(token);
  }
};

void checkSession();

const {
  data: { subscription },
} = supabase.auth.onAuthStateChange((_event, session) => {
  if (!mounted) return;

  if (session?.provider_token) {
    void fetchGitHubRepositories(session.provider_token);
  }
});

return () => {
  mounted = false;
  subscription.unsubscribe();
};
```

}, []);

const handleConnectGitHub = async () => {
if (!supabase) {
setConnectionError('Supabase is not configured. Check your environment variables.');
return;
}

```
setConnecting(true);
setConnectionError(null);

try {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      scopes: 'read:user user:email public_repo',
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    },
  });

  if (error) throw error;
} catch (error) {
  setConnectionError(
    error instanceof Error ? error.message : 'Unable to connect to GitHub.',
  );
  setConnecting(false);
}
```

};

const handleRefreshGitHub = async () => {
if (!supabase) return;

```
const { data, error } = await supabase.auth.getSession();

if (error) {
  setConnectionError(error.message);
  return;
}

await fetchGitHubRepositories(data.session?.provider_token);
```

};

return (
\<div>
\<PageHeader
title="Repositories"
description={
activeProject
? `Repositories linked to ${activeProject.name}`
: 'Manage your connected repositories'
}
actions={
\<div className="flex items-center gap-2">
{githubConnected && (
\<button              onClick={handleRefreshGitHub}              disabled={fetching}              className="flex h-7 items-center gap-1.5 rounded-sm border border-border px-2.5 text-[12px] text-secondary-foreground hover\:bg-elevated disabled\:opacity-50"            >
\<RefreshCw className={cn('h-3.5 w-3.5', fetching && 'animate-spin')} />
Refresh
\</button>
)}

```
        <button
          onClick={handleConnectGitHub}
          disabled={connecting}
          className="flex h-7 items-center gap-1.5 rounded-sm border border-border bg-surface px-2.5 text-[12px] text-secondary-foreground hover:bg-elevated hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          title="Connect your GitHub account"
        >
          <Cloud className="h-3.5 w-3.5" strokeWidth={1.75} />
          {connecting ? 'Connecting...' : githubConnected ? 'GitHub Connected' : 'Connect GitHub'}
        </button>
      </div>
    }
  />

  <PageBody>
    {connectionError && (
      <div className="mb-4 rounded-sm border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-400">
        {connectionError}
      </div>
    )}

    {/* Actual GitHub repositories */}
    <Panel
      title="Your GitHub repositories"
      action={
        <span className="text-[11px] text-muted-foreground">
          {githubConnected ? `${githubRepos.length} repositories found` : 'GitHub not connected'}
        </span>
      }
      bodyClassName="overflow-x-auto"
    >
      {fetching ? (
        <div className="flex items-center justify-center gap-2 px-3 py-8 text-[12px] text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Fetching repositories from GitHub...
        </div>
      ) : !githubConnected ? (
        <EmptyState
          icon={Cloud}
          title="Connect your GitHub account"
          description="Authorize DevSync to retrieve your repositories."
        />
      ) : githubRepos.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="No repositories found"
          description="Your GitHub account does not have any accessible repositories."
        />
      ) : (
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
              <th className="px-3 py-2 font-medium">Repository</th>
              <th className="px-3 py-2 font-medium">Language</th>
              <th className="px-3 py-2 font-medium">Visibility</th>
              <th className="hidden px-3 py-2 font-medium sm:table-cell">Default branch</th>
              <th className="px-3 py-2 font-medium">Last updated</th>
              <th className="px-3 py-2 font-medium">GitHub</th>
            </tr>
          </thead>

          <tbody>
            {githubRepos.map((repo) => (
              <tr
                key={repo.id}
                className="border-b border-border/60 last:border-0 hover:bg-elevated"
              >
                <td className="max-w-[280px] px-3 py-3">
                  <p className="font-medium text-foreground">{repo.full_name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {repo.description || 'No description provided'}
                  </p>
                </td>

                <td className="px-3 py-3 text-secondary-foreground">
                  {repo.language || '—'}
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

                <td className="hidden px-3 py-3 font-mono text-[11px] text-secondary-foreground sm:table-cell">
                  {repo.default_branch}
                </td>

                <td className="px-3 py-3 text-muted-foreground">
                  {relativeTime(repo.updated_at)}
                </td>

                <td className="px-3 py-3">
                  <a
                    href={repo.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-accent hover:underline"
                  >
                    Open <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>

    {/* Repositories already stored in DevSync */}
    <div className="mt-5">
      <Panel title="Connected DevSync repositories" bodyClassName="overflow-x-auto">
        {loading ? (
          <div className="px-3 py-8 text-center text-[12px] text-muted-foreground">
            Loading repositories...
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={GitBranch}
            title="No linked repositories"
            description="Your GitHub repositories will appear here after you link them to a DevSync project."
          />
        ) : (
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                <th className="px-3 py-2 font-medium">Repository</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Project</th>
                <th className="px-3 py-2 font-medium">Language</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">Default branch</th>
                <th className="px-3 py-2 font-medium">Last commit</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>

            <tbody>
              {visible.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => setSelected(r)}
                  className={cn(
                    'cursor-pointer border-b border-border/60 last:border-0 transition-colors hover:bg-elevated',
                    selected?.id === r.id && 'bg-elevated',
                  )}
                >
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-1.5 font-medium text-foreground">
                      <GitBranch className="h-3.5 w-3.5 text-muted-foreground" />
                      {r.name}
                    </span>
                  </td>

                  <td className="hidden px-3 py-2.5 text-muted-foreground md:table-cell">
                    {projectFor(r)?.name ?? '—'}
                  </td>

                  <td className="px-3 py-2.5">
                    <StatusBadge variant="muted">{r.language}</StatusBadge>
                  </td>

                  <td className="hidden px-3 py-2.5 font-mono text-[11px] text-secondary-foreground sm:table-cell">
                    {r.default_branch}
                  </td>

                  <td className="max-w-[260px] px-3 py-2.5">
                    <p className="truncate text-secondary-foreground">{r.last_commit_message}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {relativeTime(r.last_commit_at)}
                    </p>
                  </td>

                  <td className="px-3 py-2.5">
                    <StatusBadge variant={STATUS_VARIANT[r.status]}>
                      {r.status === 'syncing' && (
                        <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                      )}
                      {r.status}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>

    {/* Existing repository detail */}
    {selected && (
      <div className="mt-5">
        <Panel
          title={`Commit history — ${selected.name}`}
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
          <div className="px-3 py-4 text-[12px] text-muted-foreground">
            Live commit synchronization will be implemented in the next integration step.
            <div className="mt-2 flex items-center gap-2 text-secondary-foreground">
              <GitCommitHorizontal className="h-4 w-4" />
              Latest recorded commit: {selected.last_commit_message}
            </div>
          </div>
        </Panel>
      </div>
    )}
  </PageBody>
</div>
```

);
}
