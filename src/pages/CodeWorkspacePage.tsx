import { Code2 } from 'lucide-react';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/common/Panel';

export default function CodeWorkspacePage() {
  return (
    <div>
      <PageHeader title="Code Workspace" description="Editor, file tree and terminal in one place." />
      <PageBody>
        <EmptyState
          icon={Code2}
          title="Editor not connected"
          description="This module will host the in-browser code editor once a file-system backend is wired up. The layout shell is ready."
        />
      </PageBody>
    </div>
  );
}
