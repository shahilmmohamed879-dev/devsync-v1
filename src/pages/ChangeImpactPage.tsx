import { Waypoints } from 'lucide-react';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/common/Panel';

export default function ChangeImpactPage() {
  return (
    <div>
      <PageHeader title="Change Impact" description="See what a change touches before you merge it." />
      <PageBody>
        <EmptyState
          icon={Waypoints}
          title="No recent changes to analyse"
          description="Connect a repository and open a pull request to see affected files, related documentation and risk indicators."
        />
      </PageBody>
    </div>
  );
}
