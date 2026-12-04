import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PanelHeader({
  title,
  action,
  className,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex h-9 shrink-0 items-center justify-between border-b border-border px-3', className)}>
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-secondary-foreground">{title}</h2>
      {action}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('flex flex-col overflow-hidden rounded-md border border-border bg-surface', className)}>
      {title !== undefined && <PanelHeader title={title} action={action} />}
      <div className={cn('min-h-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-12 text-center', className)}>
      <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-elevated">
        <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function LoadingRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-2 p-3', className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-8 animate-pulse rounded-sm bg-elevated" style={{ opacity: 1 - i * 0.15 }} />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <p className="text-sm text-[#F85149]">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-sm border border-border px-2.5 py-1 text-xs text-secondary-foreground hover:bg-elevated"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SampleDataNotice({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2 rounded-sm border border-[#D2992233] bg-[#D299221A] px-3 py-1.5', className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-[#D29922]" />
      <p className="text-[11px] text-[#D29922]">Showing sample data — the backend is not connected yet.</p>
    </div>
  );
}
