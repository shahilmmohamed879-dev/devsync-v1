import { Bot, GitCommitHorizontal, FileText, GitBranch, type LucideIcon } from 'lucide-react';
import type { ActivityKind } from '@/types';

export const ACTIVITY_ICONS: Record<ActivityKind, LucideIcon> = {
  commit: GitCommitHorizontal,
  repository: GitBranch,
  ai_analysis: Bot,
  documentation: FileText,
};

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  commit: 'Commit',
  repository: 'Repository',
  ai_analysis: 'AI analysis',
  documentation: 'Documentation',
};
