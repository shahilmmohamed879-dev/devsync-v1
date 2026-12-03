import { Bell, CircleUser, LogOut, Search, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export function UserMenu({ collapsed = false }: { collapsed?: boolean }) {
  const navigate = useNavigate();

  return (
    <div className={cn('flex items-center gap-1', collapsed ? 'flex-col' : 'w-full flex-row-reverse')}>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            'flex items-center rounded-sm text-secondary-foreground transition-colors hover:bg-elevated hover:text-foreground',
            collapsed ? 'h-7 w-7 justify-center' : 'h-8 w-full gap-2 px-1.5',
          )}
        >
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-elevated">
            <UserRound className="h-3.5 w-3.5" strokeWidth={1.75} />
          </div>
          {!collapsed && (
            <div className="flex min-w-0 flex-1 flex-col items-start leading-tight">
              <span className="truncate text-[12px] font-medium text-foreground">Alex Rivera</span>
              <span className="truncate text-[10px] text-muted-foreground">alex@devsync.dev</span>
            </div>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent side={collapsed ? 'right' : 'top'} align="start" className="w-48 bg-popover">
          <DropdownMenuLabel className="text-[11px] text-muted-foreground">Account</DropdownMenuLabel>
          <DropdownMenuItem className="text-[12px]" onClick={() => navigate('/settings')}>
            <CircleUser className="h-3.5 w-3.5" /> Profile
          </DropdownMenuItem>
          <DropdownMenuItem className="text-[12px]" onClick={() => navigate('/help')}>
            <Search className="h-3.5 w-3.5" /> Help
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-[12px] text-[#F85149]" onClick={() => navigate('/dashboard')}>
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
