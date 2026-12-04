import { ChevronsUpDown, Plus, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { cn } from '@/lib/utils';

export function ProjectSelector() {
  const { projects, activeProject, setActiveProjectId, loading } = useWorkspace();
  const navigate = useNavigate();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'flex h-7 max-w-[220px] items-center gap-1.5 rounded-sm border border-border bg-surface px-2.5 text-[12px] text-secondary-foreground transition-colors hover:bg-elevated hover:text-foreground',
        )}
      >
        <span className="truncate">{loading ? 'Loading…' : activeProject?.name ?? 'All projects'}</span>
        <ChevronsUpDown className="h-3 w-3 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56 bg-popover">
        <DropdownMenuLabel className="text-[11px] text-muted-foreground">Current project</DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => setActiveProjectId(null)}
          className={cn('text-[12px]', !activeProject && 'text-[#7C9EFF]')}
        >
          All projects
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {projects.map((p) => (
          <DropdownMenuItem
            key={p.id}
            onClick={() => setActiveProjectId(p.id)}
            className={cn('text-[12px]', activeProject?.id === p.id && 'text-[#7C9EFF]')}
          >
            <span className="truncate">{p.name}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-[12px]" onClick={() => navigate('/projects?new=1')}>
          <Plus className="h-3.5 w-3.5" /> New project
        </DropdownMenuItem>
        <DropdownMenuItem className="text-[12px]" onClick={() => navigate('/settings')}>
          <Settings className="h-3.5 w-3.5" /> Project settings
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
