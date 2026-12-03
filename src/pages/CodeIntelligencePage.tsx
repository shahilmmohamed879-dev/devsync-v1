import { BrainCircuit } from 'lucide-react';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/common/Panel';

export default function CodeIntelligencePage() {
  return (
    <div>
      <PageHeader title="Code Intelligence" description="Understand architecture, dependencies and code health." />
      <PageBody>
        <EmptyState
          icon={BrainCircuit}
          title="No analysis results yet"
          description="Run a codebase analysis to populate architecture summaries, language distribution and detected issues."
        />
      </PageBody>
    </div>
  );
}
