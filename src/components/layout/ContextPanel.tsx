import { useWorkspace } from '@/contexts/WorkspaceContext';
import { MODULE_TITLES } from '@/components/layout/AppShell';
import type { LucideIcon } from 'lucide-react';
import {
  Bot,
  BrainCircuit,
  Code2,
  FileCode2,
  FileSearch,
  GitBranch,
  GitCommitHorizontal,
  Folder,
  FolderOpen,
  Hash,
  History,
  MessageSquare,
  Settings2,
  Waypoints,
} from 'lucide-react';
import { CodeBlock } from '@/components/common/CodeBlock';
import { StatusBadge } from '@/components/common/StatusBadge';
import { relativeTime } from '@/lib/format';

interface RowProps {
  icon: LucideIcon;
  label: string;
  value?: string;
  mono?: boolean;
}

function Row({ icon: Icon, label, value, mono }: RowProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-[12px]">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="h-3 w-3" strokeWidth={1.75} />
        {label}
      </span>
      {value !== undefined && (
        <span className={`truncate text-secondary-foreground ${mono ? 'font-mono text-[11px]' : ''}`}>{value}</span>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-border py-2 last:border-b-0">
      <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function FileChip({ path }: { path: string }) {
  return (
    <div className="mx-3 mb-1 flex items-center gap-1.5 rounded-sm border border-border bg-elevated px-2 py-1">
      <FileCode2 className="h-3 w-3 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      <span className="truncate font-mono text-[11px] text-secondary-foreground">{path}</span>
    </div>
  );
}

const AI_RELEVANT_FILES = ['src/gateway/server.ts', 'src/gateway/auth.ts', 'src/tenants/context.ts'];

export function ContextPanel({ pathname }: { pathname: string }) {
  const { activeProject, repositories, activity, findings, memory } = useWorkspace();
  const projectRepos = repositories.filter((r) => r.project_id === activeProject?.id);
  const projectFindings = findings.filter((f) => f.project_id === activeProject?.id);
  const projectMemory = memory.filter((m) => m.project_id === activeProject?.id);
  const projectActivity = activity.filter((a) => a.project_id === activeProject?.id);

  return (
    <aside className="scrollbar-thin hidden w-[264px] shrink-0 overflow-y-auto border-l border-border bg-background lg:block">
      <div className="flex h-11 items-center justify-between border-b border-border px-3">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Context</span>
        <span className="font-mono text-[10px] text-muted-foreground">
          {MODULE_TITLES[pathname]?.title ?? 'Panel'}
        </span>
      </div>

      {/* ---------- AI Assistant ---------- */}
      {pathname === '/assistant' && (
        <>
          <Section title="Current project">
            <Row
              icon={Folder}
              label="Project"
              value={activeProject?.name ?? 'None selected'}
            />
            <Row
              icon={GitBranch}
              label="Repository"
              value={projectRepos[0]?.name ?? '—'}
              mono
            />
            <Row icon={Hash} label="Branch" value={projectRepos[0]?.default_branch ?? '—'} mono />
          </Section>
          <Section title="Relevant files">
            {AI_RELEVANT_FILES.map((f) => (
              <FileChip key={f} path={f} />
            ))}
          </Section>
          <Section title="Project architecture">
            <p className="px-3 text-[11px] leading-relaxed text-muted-foreground">
              Gateway → service layer → per-tenant Postgres. Async workers consume the webhook queue.
              Documentation for each service lives alongside its source.
            </p>
          </Section>
          <Section title="Recent changes">
            {projectActivity.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-start gap-1.5 px-3 py-1">
                <GitCommitHorizontal className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-secondary-foreground">{a.title}</p>
                  <p className="text-[10px] text-muted-foreground">{relativeTime(a.created_at)}</p>
                </div>
              </div>
            ))}
          </Section>
        </>
      )}

      {/* ---------- Code Workspace ---------- */}
      {pathname === '/code' && (
        <>
          <Section title="AI assistance">
            <div className="mx-3 rounded-sm border border-border bg-elevated p-2">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Inline AI is disabled until a model backend is connected. Select code and open the assistant to ask
                questions in context.
              </p>
            </div>
          </Section>
          <Section title="Selected file">
            <Row icon={FileCode2} label="Path" value="src/gateway/server.ts" mono />
            <Row icon={Settings2} label="Language" value="TypeScript" />
            <Row icon={History} label="Last commit" value="3h ago" />
          </Section>
          <Section title="Dependencies">
            <Row icon={Hash} label="fastify" value="4.28.1" mono />
            <Row icon={Hash} label="pg" value="8.12.0" mono />
            <Row icon={Hash} label="zod" value="3.23.8" mono />
          </Section>
          <Section title="Related files">
            {['src/gateway/auth.ts', 'src/tenants/context.ts'].map((f) => (
              <FileChip key={f} path={f} />
            ))}
          </Section>
        </>
      )}

      {/* ---------- Documentation Auditor ---------- */}
      {pathname === '/docs-auditor' && (
        <>
          <Section title="Findings summary">
            <div className="flex items-center gap-3 px-3 py-1.5">
              {(['high', 'medium', 'low'] as const).map((sev) => (
                <div key={sev} className="flex flex-col items-start gap-1">
                  <StatusBadge variant={sev === 'high' ? 'error' : sev === 'medium' ? 'warning' : 'muted'}>
                    {sev}
                  </StatusBadge>
                  <span className="text-[11px] text-secondary-foreground">
                    {projectFindings.filter((f) => f.severity === sev).length}
                  </span>
                </div>
              ))}
            </div>
          </Section>
          <Section title="How to read evidence">
            <p className="px-3 text-[11px] leading-relaxed text-muted-foreground">
              Each finding pairs a documentation statement with the source that contradicts it. Verify the evidence in
              your repository before applying a suggested correction.
            </p>
          </Section>
          <Section title="Suggested correction preview">
            <CodeBlock
              language="diff"
              code={`- Requires PostgreSQL 13+\n+ Requires PostgreSQL 16+`}
              className="mx-3 mb-2"
            />
          </Section>
        </>
      )}

      {/* ---------- Project Advisor ---------- */}
      {pathname === '/advisor' && (
        <>
          <Section title="Project progress">
            <div className="px-3 py-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                <div className="h-full w-[68%] rounded-full bg-[#7C9EFF]" />
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">Roadmap v2.1 — 68% of milestones complete</p>
            </div>
          </Section>
          <Section title="Outstanding recommendations">
            {projectMemory.slice(0, 3).map((m) => (
              <div key={m.id} className="mx-3 mb-1 rounded-sm border border-border bg-elevated p-2">
                <p className="text-[11px] font-medium text-foreground">{m.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[10px] text-muted-foreground">{m.content}</p>
              </div>
            ))}
          </Section>
          <Section title="Technical decisions">
            <p className="px-3 text-[11px] leading-relaxed text-muted-foreground">
              Recommendations never change project direction on their own. Each one must be reviewed and approved by
              you before it is applied.
            </p>
          </Section>
        </>
      )}

      {/* ---------- Code Intelligence ---------- */}
      {pathname === '/code-intelligence' && (
        <>
          <Section title="Language distribution">
            {(
              [
                ['TypeScript', 62, 'bg-[#7C9EFF]'],
                ['Go', 21, 'bg-[#3FB950]'],
                ['Python', 11, 'bg-[#D29922]'],
                ['Other', 6, 'bg-[#69727D]'],
              ] as const
            ).map(([lang, pct, color]) => (
              <div key={lang} className="px-3 py-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-secondary-foreground">{lang}</span>
                  <span className="font-mono text-muted-foreground">{pct}%</span>
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-elevated">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </Section>
          <Section title="Directory structure">
            {['src/gateway', 'src/services', 'src/tenants', 'infra/'].map((d) => (
              <Row key={d} icon={FolderOpen} label={d} mono />
            ))}
          </Section>
        </>
      )}

      {/* ---------- Change Impact ---------- */}
      {pathname === '/change-impact' && (
        <>
          <Section title="Risk indicators">
            <div className="space-y-1 px-3 py-1">
              {(
                [
                  ['Blast radius', 'Medium', 'warning'],
                  ['Docs coverage', '3 gaps', 'warning'],
                  ['Test coverage', 'Stale', 'error'],
                ] as const
              ).map(([label, value, variant]) => (
                <div key={label} className="flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">{label}</span>
                  <StatusBadge variant={variant}>{value}</StatusBadge>
                </div>
              ))}
            </div>
          </Section>
          <Section title="AI recommendations">
            <p className="px-3 text-[11px] leading-relaxed text-muted-foreground">
              Impact analysis runs once a model backend is connected. Risk indicators above are computed from repository
              metadata only.
            </p>
          </Section>
        </>
      )}

      {/* ---------- Memory ---------- */}
      {pathname === '/memory' && (
        <>
          <Section title="Memory overview">
            <Row icon={MessageSquare} label="Entries" value={String(projectMemory.length)} />
            <Row icon={BrainCircuit} label="Categories" value="6" />
          </Section>
          <Section title="Recent entries">
            {projectMemory.slice(0, 3).map((m) => (
              <div key={m.id} className="mx-3 mb-1 rounded-sm border border-border bg-elevated p-2">
                <p className="text-[11px] font-medium text-foreground">{m.title}</p>
                <p className="text-[10px] text-muted-foreground">{relativeTime(m.created_at)}</p>
              </div>
            ))}
          </Section>
        </>
      )}

      {/* ---------- Dashboard / Projects / Repositories / other ---------- */}
      {!['/assistant', '/code', '/docs-auditor', '/advisor', '/code-intelligence', '/change-impact', '/memory'].includes(
        pathname,
      ) && (
        <>
          <Section title="Active project">
            <Row icon={Folder} label="Project" value={activeProject?.name ?? 'None selected'} />
            <Row icon={GitBranch} label="Repositories" value={String(projectRepos.length)} />
            <Row
              icon={FileSearch}
              label="Open findings"
              value={String(projectFindings.filter((f) => f.status === 'open').length)}
            />
          </Section>
          <Section title="Recent activity">
            {projectActivity.slice(0, 4).map((a) => (
              <div key={a.id} className="flex items-start gap-1.5 px-3 py-1">
                <GitCommitHorizontal className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-secondary-foreground">{a.title}</p>
                  <p className="text-[10px] text-muted-foreground">{relativeTime(a.created_at)}</p>
                </div>
              </div>
            ))}
          </Section>
        </>
      )}
    </aside>
  );
}
