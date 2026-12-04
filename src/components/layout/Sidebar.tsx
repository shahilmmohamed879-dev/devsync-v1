import {
  Bot,
  BrainCircuit,
  ChevronsLeft,
  ChevronsRight,
  Code2,
  FileSearch,
  FolderKanban,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  SquareActivity,
  Waypoints,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { UserMenu } from '@/components/navigation/UserMenu';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const WORKSPACE: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/repositories', label: 'Repositories', icon: GitBranch },
  { to: '/code', label: 'Code Workspace', icon: Code2 },
];

const INTELLIGENCE: NavItem[] = [
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/code-intelligence', label: 'Code Intelligence', icon: BrainCircuit },
  { to: '/docs-auditor', label: 'Documentation Auditor', icon: FileSearch },
  { to: '/change-impact', label: 'Change Impact', icon: Waypoints },
  { to: '/memory', label: 'Project Memory', icon: SquareActivity },
  { to: '/advisor', label: 'Project Advisor', icon: Sparkles },
];

const SYSTEM: NavItem[] = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help', icon: HelpCircle },
];

function NavSection({
  label,
  items,
  collapsed,
  onNavigate,
}: {
  label: string;
  items: NavItem[];
  collapsed: boolean;
  onNavigate: () => void;
}) {
  return (
    <div className="px-2">
      {!collapsed && (
        <p className="px-2 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {label}
        </p>
      )}
      {collapsed && <div className="mx-2 border-t border-border pt-3" />}
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-2 rounded-sm px-2 py-1.5 text-[13px] text-secondary-foreground transition-colors',
                  'hover:bg-elevated hover:text-foreground',
                  isActive &&
                    'bg-elevated text-foreground after:absolute after:left-0 after:top-1/2 after:h-4 after:w-0.5 after:-translate-y-1/2 after:rounded-full after:bg-[#7C9EFF]',
                )
              }
            >
              <item.icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        'flex h-full shrink-0 flex-col border-r border-border bg-sidebar transition-[width] duration-150',
        collapsed ? 'w-[52px]' : 'w-[205px]',
      )}
    >
      {/* Brand */}
      <div className="flex h-11 items-center gap-2 border-b border-border px-3">
        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#7C9EFF]">
          <Waypoints className="h-3 w-3 text-[#0D0F12]" strokeWidth={2.25} />
        </div>
        {!collapsed && <span className="text-[13px] font-semibold tracking-tight text-foreground">DevSync</span>}
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="ml-auto flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-opacity hover:bg-elevated hover:text-foreground focus:opacity-100 [aside:hover_&]:opacity-100"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsLeft className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="scrollbar-thin flex-1 overflow-y-auto pb-3">
        <NavSection label="Workspace" items={WORKSPACE} collapsed={collapsed} onNavigate={() => {}} />
        <NavSection label="Intelligence" items={INTELLIGENCE} collapsed={collapsed} onNavigate={() => {}} />
        <NavSection label="System" items={SYSTEM} collapsed={collapsed} onNavigate={() => {}} />
      </nav>

      {/* Bottom: user */}
      <div className="border-t border-border p-2">
        {collapsed ? (
          <UserMenu collapsed />
        ) : (
          <UserMenu />
        )}
      </div>
    </aside>
  );
}
