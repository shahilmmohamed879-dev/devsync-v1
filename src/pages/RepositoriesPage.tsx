import { Cloud, GitBranch, GitCommitHorizontal, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel, EmptyState } from '@/components/common/Panel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { relativeTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Repository } from '@/types';

const STATUS_VARIANT: Record<Repository['status'], 'success' | 'warning' | 'error'> = {
  connected: 'success',
  syncing: 'warning',
  error: 'error',
};

export default function RepositoriesPage() {
  const { repositories, projects, activeProject, loading } = useWorkspace();
  const [selected, setSelected] = useState<Repository | null>(null);

  const visible = activeProject ? repositories.filter((r) => r.project_id === activeProject.id) : repositories;
  const projectFor = (r: Repository) => projects.find((p) => p.id === r.project_id);

  return (
    <div>
      <PageHeader
        title="Repositories"
        description={activeProject ? `Repositories linked to ${activeProject.name}` : 'All connected repositories'}
        actions={
          <button
            className="flex h-7 items-center gap-1.5 rounded-sm border border-border bg-surface px-2.5 text-[12px] text-secondary-foreground hover:bg-elevated hover:text-foreground"
            title="GitHub OAuth integration is not connected yet"
          >
            <Cloud className="h-3.5 w-3.5" strokeWidth={1.75} /> Connect GitHub
          </button>
        }
      />
      <PageBody>
        <Panel title="Connected repositories" bodyClassName="overflow-x-auto">
          {loading ? null : visible.length === 0 ? (
            <EmptyState
              icon={GitBranch}
              title="No repositories"
              description="Connect a GitHub repository to start tracking commits and analyses."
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
                        <GitBranch className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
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
                      <p className="text-[10px] text-muted-foreground">{relativeTime(r.last_commit_at)}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge variant={STATUS_VARIANT[r.status]}>
                        {r.status === 'syncing' && <RefreshCw className="h-2.5 w-2.5 animate-spin" />}
                        {r.status}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        {/* Commit history detail */}
        {selected && (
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
            {[
              { msg: selected.last_commit_message, meta: `${selected.default_branch} · latest`, at: selected.last_commit_at },
              { msg: 'docs: regenerate API reference', meta: selected.default_branch, at: new Date(Date.now() - 2 * 24 * 3600_000).toISOString() },
              { msg: 'refactor: extract tenant middleware', meta: selected.default_branch, at: new Date(Date.now() - 5 * 24 * 3600_000).toISOString() },
              { msg: 'test: add gateway integration suite', meta: selected.default_branch, at: new Date(Date.now() - 8 * 24 * 3600_000).toISOString() },
            ].map((c, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-2">
                <GitCommitHorizontal className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[12px] text-foreground">{c.msg}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{c.meta}</p>
                </div>
                <span className="whitespace-nowrap text-[11px] text-muted-foreground">{relativeTime(c.at)}</span>
              </div>
            ))}
            <p className="px-3 py-2 text-[11px] text-muted-foreground">
              Sample history — live commit data appears once GitHub is connected.
            </p>
          </Panel>
        )}
      </PageBody>
    </div>
  );
}
