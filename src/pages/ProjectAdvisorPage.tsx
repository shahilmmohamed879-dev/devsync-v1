import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel, EmptyState, SampleDataNotice } from '@/components/common/Panel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { cn } from '@/lib/utils';

const RECOMMENDATIONS = [
  {
    id: 'r1',
    title: 'Split gateway into auth and routing layers',
    kind: 'Architecture',
    severity: 'medium' as const,
    status: 'pending' as const,
    detail:
      'The gateway module mixes request authentication and route dispatch. Extracting auth into its own layer would reduce the blast radius of token-rotation changes.',
  },
  {
    id: 'r2',
    title: 'Add integration tests for webhook retries',
    kind: 'Testing',
    severity: 'high' as const,
    status: 'pending' as const,
    detail:
      'Retry logic was added in the last sprint without coverage. A temporary outage could silently drop deliveries.',
  },
  {
    id: 'r3',
    title: 'Document the realtime-collector service',
    kind: 'Documentation',
    severity: 'low' as const,
    status: 'approved' as const,
    detail:
      'This service has no architecture documentation. A short section in ARCHITECTURE.md would close the largest coverage gap.',
  },
];

const ROADMAP = [
  { phase: 'Now', items: ['Rate-limit headers in gateway', 'Webhook retry hardening'] },
  { phase: 'Next', items: ['Realtime collector GA', 'Saved dashboard layouts'] },
  { phase: 'Later', items: ['Multi-region read replicas', 'Plugin API'] },
];

export default function ProjectAdvisorPage() {
  return (
    <div>
      <PageHeader
        title="Project Advisor"
        description="Autonomous recommendations for project health and direction. Nothing changes until you approve it."
      />
      <PageBody>
        <SampleDataNotice className="mb-1" />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Recommendations */}
          <Panel title="Recommendations" className="xl:col-span-2" bodyClassName="divide-y divide-border/60">
            {RECOMMENDATIONS.map((r) => (
              <div key={r.id} className="flex items-start gap-3 p-4">
                <div
                  className={cn(
                    'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border',
                    r.status === 'approved'
                      ? 'border-[#3FB95033] bg-[#3FB9501A]'
                      : r.severity === 'high'
                        ? 'border-[#F8514933] bg-[#F851491A]'
                        : 'border-border bg-elevated',
                  )}
                >
                  {r.status === 'approved' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#3FB950]" strokeWidth={1.75} />
                  ) : r.severity === 'high' ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-[#F85149]" strokeWidth={1.75} />
                  ) : (
                    <Info className="h-3.5 w-3.5 text-[#D29922]" strokeWidth={1.75} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[13px] font-medium text-foreground">{r.title}</h3>
                    <StatusBadge variant={r.severity === 'high' ? 'error' : r.severity === 'medium' ? 'warning' : 'muted'}>
                      {r.severity}
                    </StatusBadge>
                    <StatusBadge variant="muted">{r.kind}</StatusBadge>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{r.detail}</p>
                </div>
                {r.status === 'pending' && (
                  <div className="flex shrink-0 gap-1.5">
                    <button className="h-6 rounded-sm border border-border px-2 text-[11px] text-secondary-foreground hover:bg-elevated">
                      Dismiss
                    </button>
                    <button className="h-6 rounded-sm bg-[#7C9EFF] px-2 text-[11px] font-medium text-[#0D0F12] hover:bg-[#93AEFF]">
                      Approve
                    </button>
                  </div>
                )}
              </div>
            ))}
          </Panel>

          {/* Roadmap + health */}
          <div className="space-y-5">
            <Panel title="Project health" bodyClassName="p-4">
              <div className="flex items-center gap-3">
                <Sparkles className="h-4 w-4 text-[#7C9EFF]" strokeWidth={1.75} />
                <div className="flex-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                    <div className="h-full w-[72%] rounded-full bg-[#3FB950]" />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">Good — 72/100. Two high-severity gaps remain.</p>
                </div>
              </div>
            </Panel>

            <Panel title="Suggested roadmap" bodyClassName="divide-y divide-border/60">
              {ROADMAP.map((r) => (
                <div key={r.phase} className="p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{r.phase}</p>
                  <ul className="mt-1.5 space-y-1">
                    {r.items.map((i) => (
                      <li key={i} className="text-[12px] text-secondary-foreground">
                        {i}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </Panel>
          </div>
        </div>
      </PageBody>
    </div>
  );
}
