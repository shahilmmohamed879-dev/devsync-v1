import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/common/Panel';
import { Bot } from 'lucide-react';

export default function AssistantPage() {
  const { activeProject } = useWorkspace();

  return (
    <div>
      <PageHeader title="AI Assistant" description="Conversational workspace scoped to your project." />
      <PageBody>
        <EmptyState
          icon={Bot}
          title="Assistant backend not connected"
          description={
            activeProject
              ? `The chat interface is ready, but no language-model backend is configured yet. Once connected, conversations will be scoped to ${activeProject.name}.`
              : 'The chat interface is ready, but no language-model backend is configured yet. Select a project to scope future conversations.'
          }
        />
      </PageBody>
    </div>
  );
}
