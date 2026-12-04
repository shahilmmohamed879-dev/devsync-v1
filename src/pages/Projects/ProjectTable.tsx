import { Archive, FolderKanban, MoreHorizontal, Pause, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/Panel';
import { deleteProject, updateProjectStatus } from '@/lib/dataService';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { relativeTime } from '@/lib/format';
import type { Project } from '@/types';

export function ProjectTable({ projects }: { projects: Project[] }) {
  const { patchProject, removeProject } = useWorkspace();
  const [detail, setDetail] = useState<Project | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null);

  const changeStatus = async (p: Project, status: Project['status']) => {
    patchProject(p.id, { status });
    try {
      await updateProjectStatus(p.id, status);
    } catch {
      patchProject(p.id, { status: p.status });
    }
  };

  const doDelete = async (p: Project) => {
    removeProject(p.id);
    try {
      await deleteProject(p.id);
    } catch {
      // row stays removed locally; refresh will reconcile
    }
  };

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No projects match"
        description="Adjust your search or filters, or create a new project."
      />
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-md border border-border bg-surface">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
              <th className="px-3 py-2 font-medium">Project</th>
              <th className="hidden px-3 py-2 font-medium lg:table-cell">Languages</th>
              <th className="hidden px-3 py-2 font-medium md:table-cell">Last modified</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="w-8 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-elevated">
                <td className="max-w-[320px] px-3 py-2.5">
                  <button onClick={() => setDetail(p)} className="block max-w-full text-left">
                    <p className="truncate font-medium text-foreground hover:text-[#7C9EFF]">{p.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{p.description}</p>
                  </button>
                </td>
                <td className="hidden px-3 py-2.5 lg:table-cell">
                  <div className="flex flex-wrap gap-1">
                    {p.languages.map((l) => (
                      <StatusBadge key={l} variant="muted">
                        {l}
                      </StatusBadge>
                    ))}
                  </div>
                </td>
                <td className="hidden whitespace-nowrap px-3 py-2.5 text-muted-foreground md:table-cell">
                  {relativeTime(p.last_modified)}
                </td>
                <td className="px-3 py-2.5">
                  <StatusBadge variant={p.status === 'active' ? 'success' : p.status === 'paused' ? 'warning' : 'muted'}>
                    {p.status}
                  </StatusBadge>
                </td>
                <td className="px-2 py-2.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-elevated hover:text-foreground">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44 bg-popover">
                      <DropdownMenuItem className="text-[12px]" onClick={() => changeStatus(p, 'active')}>
                        <Play className="h-3.5 w-3.5" /> Set active
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-[12px]" onClick={() => changeStatus(p, 'paused')}>
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-[12px]" onClick={() => changeStatus(p, 'archived')}>
                        <Archive className="h-3.5 w-3.5" /> Archive
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-[12px] text-[#F85149]"
                        onClick={() => setConfirmDelete(p)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detail drawer */}
      {detail && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setDetail(null)}
          role="dialog"
        >
          <div
            className="scrollbar-thin h-full w-full max-w-sm overflow-y-auto border-l border-border bg-surface p-5 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-sm font-semibold text-foreground">{detail.name}</h2>
                <p className="font-mono text-[11px] text-muted-foreground">{detail.slug}</p>
              </div>
              <StatusBadge variant={detail.status === 'active' ? 'success' : 'muted'}>{detail.status}</StatusBadge>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-secondary-foreground">{detail.description}</p>
            <dl className="mt-4 space-y-2 text-[12px]">
              <div className="flex justify-between border-b border-border/60 pb-2">
                <dt className="text-muted-foreground">Languages</dt>
                <dd className="text-secondary-foreground">{detail.languages.join(', ')}</dd>
              </div>
              <div className="flex justify-between border-b border-border/60 pb-2">
                <dt className="text-muted-foreground">Created</dt>
                <dd className="text-secondary-foreground">{relativeTime(detail.created_at)}</dd>
              </div>
              <div className="flex justify-between border-b border-border/60 pb-2">
                <dt className="text-muted-foreground">Last modified</dt>
                <dd className="text-secondary-foreground">{relativeTime(detail.last_modified)}</dd>
              </div>
            </dl>
            <button
              onClick={() => setDetail(null)}
              className="mt-5 w-full rounded-sm border border-border py-1.5 text-[12px] text-secondary-foreground hover:bg-elevated"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <AlertDialog open={confirmDelete !== null} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent className="border-border bg-elevated">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Delete “{confirmDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This removes the project and detaches its repositories. Linked audit history is also removed. This cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border bg-surface text-secondary-foreground hover:bg-elevated">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#F85149] text-white hover:bg-[#F85149CC]"
              onClick={() => {
                if (confirmDelete) void doDelete(confirmDelete);
                setConfirmDelete(null);
              }}
            >
              Delete project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
