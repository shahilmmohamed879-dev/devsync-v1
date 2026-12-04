import {
  Bot,
  BrainCircuit,
  Code2,
  FileSearch,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  Sparkles,
  SquareActivity,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

interface NavTarget {
  to: string;
  label: string;
  icon: LucideIcon;
  keywords: string;
}

const TARGETS: NavTarget[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, keywords: 'overview home' },
  { to: '/projects', label: 'Projects', icon: FolderKanban, keywords: 'manage create' },
  { to: '/repositories', label: 'Repositories', icon: GitBranch, keywords: 'github git repos' },
  { to: '/code', label: 'Code Workspace', icon: Code2, keywords: 'editor ide files' },
  { to: '/assistant', label: 'AI Assistant', icon: Bot, keywords: 'chat ask ai' },
  { to: '/code-intelligence', label: 'Code Intelligence', icon: BrainCircuit, keywords: 'architecture understand' },
  { to: '/docs-auditor', label: 'Documentation Auditor', icon: FileSearch, keywords: 'docs audit findings' },
  { to: '/change-impact', label: 'Change Impact', icon: Waypoints, keywords: 'risk analysis changes' },
  { to: '/memory', label: 'Project Memory', icon: SquareActivity, keywords: 'knowledge decisions notes' },
  { to: '/advisor', label: 'Project Advisor', icon: Sparkles, keywords: 'recommendations roadmap health' },
];

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [onOpenChange]);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Jump to module or search projects…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigate">
          {TARGETS.map((t) => (
            <CommandItem
              key={t.to}
              value={`${t.label} ${t.keywords}`}
              onSelect={() => {
                navigate(t.to);
                onOpenChange(false);
              }}
            >
              <t.icon className="mr-2 h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
              {t.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
