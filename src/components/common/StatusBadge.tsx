import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium leading-4',
  {
    variants: {
      variant: {
        neutral: 'border-border bg-surface text-secondary-foreground',
        accent: 'border-[#7C9EFF33] bg-[#7C9EFF1A] text-[#7C9EFF]',
        success: 'border-[#3FB95033] bg-[#3FB9501A] text-[#3FB950]',
        warning: 'border-[#D2992233] bg-[#D299221A] text-[#D29922]',
        error: 'border-[#F8514933] bg-[#F851491A] text-[#F85149]',
        muted: 'border-border bg-transparent text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'neutral' },
  },
);

export interface StatusBadgeProps extends VariantProps<typeof badgeVariants> {
  children: ReactNode;
  className?: string;
}

export function StatusBadge({ children, variant, className }: StatusBadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)}>{children}</span>;
}
