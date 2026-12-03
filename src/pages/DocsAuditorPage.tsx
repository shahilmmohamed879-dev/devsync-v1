import { FileSearch } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel, EmptyState, LoadingRows, SampleDataNotice } from '@/components/common/Panel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { CodeBlock } from '@/components/common/CodeBlock';
import { updateFindingStatus } from '@/lib/dataService';
import { cn } from '@/lib/utils';
import type { DocFinding, FindingSeverity } from '@/types';

const SEVERITY_VARIANT: Record<FindingSeverity, 'error' | 'warning' | 'muted'> = {
  high: 'error',
  medium: 'warning',
  low: 'muted',
};

const STATUS_VARIANT: Record<DocFinding['status'], 'error' | 'warning' | 'success'> = {
  open: 'error',
  in_review: 'warning',
  resolved: 'success',
};

export default function DocsAuditorPage() {
  const { findings, projects, loading, patchFinding, activeProject } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const scoped = useMemo(
    () => (activeProject ? findings.filter((f) => f.project_id === activeProject.id) : findings),
    [findings, activeProject],
  );
  const selected = scoped.find((f) => f.id === selectedId) ?? null;

  const setStatus = async (f: DocFinding, status: DocFinding['status']) => {
    const prev = f.status;
    patchFinding(f.id, { status });
    try {
      await updateFindingStatus(f.id, status);
    } catch {
      patchFinding(f.id, { status: prev });
    }
  };

  if (loading) return <LoadingRows rows={6} />;

  return (
    <div>
      <PageHeader
        title="Documentation Auditor"
        description="Finds where your documentation and your code disagree. Findings below are sample data until a real audit runs."
      />
      <PageBody>
        <SampleDataNotice className="mb-1" />

        {scoped.length === 0 ? (
          <EmptyState
            icon={FileSearch}
            title="No findings"
            description="Run an audit on a project to surface documentation drift, broken references and coverage gaps."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
            {/* Findings table */}
            <Panel title="Findings" bodyClassName="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                    <th className="px-3 py-2 font-medium">File</th>
                    <th className="px-3 py-2 font-medium">Issue</th>
                    <th className="hidden px-3 py-2 font-medium sm:table-cell">Category</th>
                    <th className="px-3 py-2 font-medium">Severity</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {scoped.map((f) => (
                    <tr
                      key={f.id}
                      onClick={() => setSelectedId(f.id)}
                      className={cn(
                        'cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-elevated',
                        selected?.id === f.id && 'bg-elevated',
                      )}
                    >
                      <td className="px-3 py-2.5 font-mono text-[11px] text-secondary-foreground">{f.file_path}</td>
                      <td className="max-w-[220px] truncate px-3 py-2.5 text-foreground">{f.issue}</td>
                      <td className="hidden px-3 py-2.5 text-muted-foreground sm:table-cell">{f.category}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge variant={SEVERITY_VARIANT[f.severity]}>{f.severity}</StatusBadge>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge variant={STATUS_VARIANT[f.status]}>{f.status.replace('_', ' ')}</StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>

            {/* Finding detail */}
            <Panel title={selected ? `Finding — ${selected.file_path}` : 'Finding detail'} bodyClassName="p-4 space-y-3">
              {!selected ? (
                <EmptyState
                  icon={FileSearch}
                  title="Select a finding"
                  description="Choose a row to see the explanation, evidence and suggested correction."
                  className="py-8"
                />
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-foreground">{selected.issue}</h3>
                    <StatusBadge variant={SEVERITY_VARIANT[selected.severity]}>{selected.severity}</StatusBadge>
                  </div>
                  <p className="text-[12px] leading-relaxed text-secondary-foreground">{selected.explanation}</p>

                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Conflicting documentation
                    </p>
                    <p className="font-mono text-[11px] text-[#7C9EFF]">{selected.conflicting_doc}</p>
                  </div>

                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Evidence
                    </p>
                    <CodeBlock language="text" code={selected.evidence} />
                  </div>

                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Suggested correction
                    </p>
                    <p className="text-[12px] leading-relaxed text-secondary-foreground">{selected.suggested_fix}</p>
                  </div>

                  <div className="flex gap-2 border-t border-border pt-3">
                    {(['open', 'in_review', 'resolved'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => void setStatus(selected, s)}
                        className={cn(
                          'flex-1 rounded-sm border px-2 py-1 text-[11px] transition-colors',
                          selected.status === s
                            ? 'border-[#7C9EFF66] bg-[#7C9EFF1A] text-[#7C9EFF]'
                            : 'border-border bg-elevated text-secondary-foreground hover:text-foreground',
                        )}
                      >
                        {s.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </Panel>
          </div>
        )}
      </PageBody>
    </div>
  );
}
