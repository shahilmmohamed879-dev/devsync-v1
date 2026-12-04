import { Settings } from 'lucide-react';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel } from '@/components/common/Panel';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { SampleDataNotice } from '@/components/common/Panel';

export default function SettingsPage() {
  const { status } = useWorkspace();

  return (
    <div>
      <PageHeader title="Settings" description="Workspace and account configuration." />
      <PageBody>
        <Panel title="Backend connection" bodyClassName="p-4 space-y-2">
          <p className="text-[12px] text-secondary-foreground">
            Data source:{' '}
            <span className="font-mono text-[#7C9EFF]">
              {status === 'connected' ? 'Supabase (live)' : status === 'loading' ? 'connecting…' : 'sample data'}
            </span>
          </p>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            When the database is reachable, projects, repositories, audit findings and project memory are stored and
            synced for you. Otherwise the workspace runs on clearly-labeled sample data.
          </p>
          {status !== 'connected' && <SampleDataNotice />}
        </Panel>
      </PageBody>
    </div>
  );
}
