import { Bot, FileSearch, FolderKanban, GitBranch, Plus, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel, PanelHeader, EmptyState, LoadingRows, SampleDataNotice } from '@/components/common/Panel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ACTIVITY_ICONS } from '@/lib/activityMeta';
import { relativeTime } from '@/lib/format';

function StatBlock({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof GitBranch;
  label: string;
  value: number | string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-border bg-surface px-4 py-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-border bg-elevated">
        <Icon className="h-3.5 w-3.5 text-[#7C9EFF]" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold leading-tight text-foreground">{value}</p>
        <p className="truncate text-[11px] text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { projects, repositories, findings, activity, loading, activeProject } = useWorkspace();
  const navigate = useNavigate();

  if (loading) return <LoadingRows rows={8} />;

  const openFindings = findings.filter((f) => f.status === 'open').length;
  const recentAnalyses = activity.filter((a) => a.kind === 'ai_analysis').length;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={activeProject ? `Scoped to ${activeProject.name}` : 'All projects in this workspace'}
        actions={
          <>
            <button
              onClick={() => navigate('/assistant')}
              className="flex h-7 items-center gap-1.5 rounded-sm border border-border bg-surface px-2.5 text-[12px] text-secondary-foreground hover:bg-elevated hover:text-foreground"
            >
              <Bot className="h-3.5 w-3.5" strokeWidth={1.75} /> Open AI Assistant
            </button>
            <button
              onClick={() => navigate('/projects?new=1')}
              className="flex h-7 items-center gap-1.5 rounded-sm bg-[#7C9EFF] px-2.5 text-[12px] font-medium text-[#0D0F12] hover:bg-[#93AEFF]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} /> New Project
            </button>
          </>
        }
      />
      <PageBody>
        <SampleDataNotice className="mb-1" />

        {/* Overview stats */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatBlock icon={FolderKanban} label="Projects" value={projects.length} detail="in this workspace" />
          <StatBlock
            icon={GitBranch}
            label="Repositories"
            value={repositories.length}
            detail={`${repositories.filter((r) => r.status === 'connected').length} connected`}
          />
          <StatBlock icon={FileSearch} label="Pending findings" value={openFindings} detail="open audit findings" />
          <StatBlock icon={Bot} label="Recent analyses" value={recentAnalyses} detail="AI runs in the last 7 days" />
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Recent projects */}
          <Panel title="Recent projects" className="xl:col-span-2" bodyClassName="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Project</th>
                  <th className="hidden px-3 py-2 font-medium md:table-cell">Languages</th>
                  <th className="hidden px-3 py-2 font-medium sm:table-cell">Last modified</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {projects.slice(0, 5).map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => navigate('/projects')}
                    className="cursor-pointer border-b border-border/60 last:border-0 transition-colors hover:bg-elevated"
                  >
                    <td className="max-w-[220px] px-3 py-2">
                      <p className="truncate font-medium text-foreground">{p.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{p.description}</p>
                    </td>
                    <td className="hidden px-3 py-2 md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {p.languages.map((l) => (
                          <StatusBadge key={l} variant="muted">
                            {l}
                          </StatusBadge>
                        ))}
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-2 text-muted-foreground sm:table-cell">
                      {relativeTime(p.last_modified)}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge variant={p.status === 'active' ? 'success' : 'muted'}>{p.status}</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {projects.length === 0 && (
              <EmptyState icon={FolderKanban} title="No projects yet" description="Create your first project to get started." />
            )}
          </Panel>

          {/* Quick actions */}
          <Panel title="Quick actions" bodyClassName="grid gap-2 p-3">
            {(
              [
                ['Create Project', 'Register a new software project', FolderKanban, '/projects?new=1'],
                ['Connect Repository', 'Link a GitHub repository', GitBranch, '/repositories'],
                ['Open AI Assistant', 'Ask questions about your code', Bot, '/assistant'],
              ] as const
            ).map(([label, desc, Icon, to]) => (
              <button
                key={label}
                onClick={() => navigate(to)}
                className="flex items-center gap-3 rounded-sm border border-border bg-elevated px-3 py-2.5 text-left transition-colors hover:border-[#7C9EFF66]"
              >
                <Icon className="h-4 w-4 shrink-0 text-[#7C9EFF]" strokeWidth={1.75} />
                <span>
                  <span className="block text-[12px] font-medium text-foreground">{label}</span>
                  <span className="block text-[11px] text-muted-foreground">{desc}</span>
                </span>
              </button>
            ))}
          </Panel>
        </div>

        {/* Recent activity */}
        <Panel title="Recent activity" bodyClassName="divide-y divide-border/60">
          {activity.slice(0, 8).map((a) => {
            const Icon = ACTIVITY_ICONS[a.kind];
            const project = projects.find((p) => p.id === a.project_id);
            return (
              <div key={a.id} className="flex items-center gap-3 px-3 py-2">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-border bg-elevated">
                  <Icon className="h-3 w-3 text-secondary-foreground" strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] text-foreground">{a.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{a.detail}</p>
                </div>
                {project && <StatusBadge variant="muted" className="hidden sm:inline-flex">{project.name}</StatusBadge>}
                <span className="whitespace-nowrap text-[11px] text-muted-foreground">{relativeTime(a.created_at)}</span>
              </div>
            );
          })}
        </Panel>
      </PageBody>
    </div>
  );
}
