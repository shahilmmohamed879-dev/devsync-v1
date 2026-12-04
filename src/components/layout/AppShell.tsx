import { Circle, GitBranch, PanelRightClose, PanelRightOpen, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';import { CommandPalette } from '@/components/navigation/CommandPalette';
import { ProjectSelector } from '@/components/navigation/ProjectSelector';
import { UserMenu } from '@/components/navigation/UserMenu';
import { cn } from '@/lib/utils';

import { Sidebar } from '@/components/layout/Sidebar';
import { ContextPanel } from '@/components/layout/ContextPanel';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { StatusBadge } from '@/components/common/StatusBadge';

export const MODULE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Workspace overview' },
  '/projects': { title: 'Projects', subtitle: 'Manage software projects' },
  '/repositories': { title: 'Repositories', subtitle: 'Connected Git repositories' },
  '/code': { title: 'Code Workspace', subtitle: 'Editor and file tree' },
  '/assistant': { title: 'AI Assistant', subtitle: 'Conversational workspace' },
  '/code-intelligence': { title: 'Code Intelligence', subtitle: 'Codebase understanding' },
  '/docs-auditor': { title: 'Documentation Auditor', subtitle: 'Docs vs. reality' },
  '/change-impact': { title: 'Change Impact', subtitle: 'Impact of recent changes' },
  '/memory': { title: 'Project Memory', subtitle: 'Persistent project knowledge' },
  '/advisor': { title: 'Project Advisor', subtitle: 'Autonomous recommendations' },
  '/settings': { title: 'Settings', subtitle: 'Workspace configuration' },
  '/help': { title: 'Help', subtitle: 'Guides and shortcuts' },
};

export function AppShell() {
  const location = useLocation();
  const { status, loading, error, refresh } = useWorkspace();
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const meta = MODULE_TITLES[location.pathname] ?? { title: 'DevSync', subtitle: '' };
  const showContextPanel = !rightCollapsed && !['/settings', '/help'].includes(location.pathname);

  return (
    <div className="flex h-full w-full overflow-hidden bg-background">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top navigation */}
        <header className="flex h-11 shrink-0 items-center gap-3 border-b border-border bg-background px-4">
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="truncate text-[13px] font-semibold text-foreground">{meta.title}</h1>
            <span className="hidden truncate text-[11px] text-muted-foreground lg:block">{meta.subtitle}</span>
          </div>

          <div className="mx-auto flex items-center gap-2">
            <ProjectSelector />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPaletteOpen(true)}
              className="flex h-7 items-center gap-2 rounded-sm border border-border bg-surface px-2.5 text-[11px] text-muted-foreground transition-colors hover:bg-elevated hover:text-secondary-foreground"
            >
              <Search className="h-3 w-3" strokeWidth={1.75} />
              <span className="hidden md:inline">Search…</span>
              <kbd className="hidden rounded-sm border border-border bg-elevated px-1 font-mono text-[10px] md:inline">⌘K</kbd>
            </button>

            <button
              onClick={() => setRightCollapsed((v) => !v)}
              className="flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-elevated hover:text-secondary-foreground"
              aria-label={rightCollapsed ? 'Expand context panel' : 'Collapse context panel'}
              title={rightCollapsed ? 'Expand context panel' : 'Collapse context panel'}
            >
              {rightCollapsed ? (
                <PanelRightOpen className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <PanelRightClose className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>

            {status === 'connected' && (
              <StatusBadge variant="success" className="hidden xl:inline-flex">
                <Circle className="h-1.5 w-1.5 fill-current" /> Live data
              </StatusBadge>
            )}
            {status === 'sample' && !loading && (
              <StatusBadge variant="warning" className="hidden xl:inline-flex">
                <Circle className="h-1.5 w-1.5 fill-current" /> Sample data
              </StatusBadge>
            )}
            <UserMenu />
          </div>
        </header>

        {error && (
          <div className="flex items-center justify-between border-b border-[#F8514933] bg-[#F851491A] px-4 py-1.5">
            <p className="text-[11px] text-[#F85149]">Database error: {error}</p>
            <button onClick={() => void refresh()} className="text-[11px] text-[#F85149] underline">
              Retry
            </button>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <main className="scrollbar-thin min-w-0 flex-1 overflow-y-auto bg-workspace">
            <div key={location.pathname} className="animate-fade-in h-full">
              {loading ? (
                <div className="flex h-full items-center justify-center">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <GitBranch className="h-3.5 w-3.5 animate-pulse" />
                    Loading workspace…
                  </div>
                </div>
              ) : (
                <Outlet />
              )}
            </div>
          </main>

          {showContextPanel && <ContextPanel pathname={location.pathname} />}
        </div>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
