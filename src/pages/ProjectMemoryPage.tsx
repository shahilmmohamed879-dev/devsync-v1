import { useState } from 'react';
import { SquareActivity, Plus, Tag } from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel, EmptyState, LoadingRows } from '@/components/common/Panel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { relativeTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MemoryCategory } from '@/types';

const CATEGORIES: { value: MemoryCategory; label: string; variant: 'accent' | 'success' | 'warning' | 'error' | 'muted' }[] = [
  { value: 'requirement', label: 'Requirements', variant: 'accent' },
  { value: 'decision', label: 'Decisions', variant: 'success' },
  { value: 'note', label: 'Technical notes', variant: 'warning' },
  { value: 'conversation', label: 'Conversations', variant: 'error' },
  { value: 'milestone', label: 'Milestones', variant: 'accent' },
  { value: 'specification', label: 'Specifications', variant: 'muted' },
];

export default function ProjectMemoryPage() {
  const { memory, activeProject, loading } = useWorkspace();
  const [category, setCategory] = useState<MemoryCategory | 'all'>('all');

  const scoped = (activeProject ? memory.filter((m) => m.project_id === activeProject.id) : memory).filter(
    (m) => category === 'all' || m.category === category,
  );

  if (loading) return <LoadingRows rows={6} />;

  return (
    <div>
      <PageHeader
        title="Project Memory"
        description={activeProject ? `Persistent knowledge for ${activeProject.name}` : 'Persistent knowledge across projects'}
      />
      <PageBody>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setCategory('all')}
            className={cn(
              'rounded-sm border px-2.5 py-1 text-[11px] transition-colors',
              category === 'all'
                ? 'border-[#7C9EFF66] bg-[#7C9EFF1A] text-[#7C9EFF]'
                : 'border-border bg-surface text-secondary-foreground hover:text-foreground',
            )}
          >
            All
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setCategory(c.value)}
              className={cn(
                'rounded-sm border px-2.5 py-1 text-[11px] transition-colors',
                category === c.value
                  ? 'border-[#7C9EFF66] bg-[#7C9EFF1A] text-[#7C9EFF]'
                  : 'border-border bg-surface text-secondary-foreground hover:text-foreground',
              )}
            >
              {c.label}
            </button>
          ))}
        </div>

        {scoped.length === 0 ? (
          <EmptyState
            icon={SquareActivity}
            title="No memory entries"
            description="Project memory stores requirements, decisions and milestones so AI assistance stays grounded in your project's history."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {scoped.map((m) => (
              <Panel key={m.id} bodyClassName="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[13px] font-medium leading-snug text-foreground">{m.title}</h3>
                  <StatusBadge variant={CATEGORIES.find((c) => c.value === m.category)?.variant ?? 'muted'}>
                    <Tag className="h-2.5 w-2.5" />
                    {m.category}
                  </StatusBadge>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">{m.content}</p>
                <p className="mt-3 text-[10px] text-muted-foreground">{relativeTime(m.created_at)}</p>
              </Panel>
            ))}
          </div>
        )}
      </PageBody>
    </div>
  );
}
