import { CircleHelp } from 'lucide-react';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { Panel } from '@/components/common/Panel';

export default function HelpPage() {
  return (
    <div>
      <PageHeader title="Help" description="Guides and shortcuts for getting around DevSync." />
      <PageBody>
        <Panel title="Keyboard shortcuts" bodyClassName="p-4">
          <ul className="space-y-1.5 text-[12px] text-secondary-foreground">
            <li>
              <kbd className="rounded border border-border bg-elevated px-1 font-mono text-[10px]">⌘K</kbd> — open the
              command palette
            </li>
          </ul>
        </Panel>
        <Panel title="Documentation" bodyClassName="p-4">
          <p className="text-[12px] text-muted-foreground">
            More guides are coming as modules come online. For now, use the command palette to jump between modules.
          </p>
        </Panel>
      </PageBody>
    </div>
  );
}
