import { useWorkspace } from '@/contexts/WorkspaceContext';
import { createProject } from '@/lib/dataService';
import { slugify } from '@/lib/format';
import { X } from 'lucide-react';
import { useState } from 'react';
import type { ProjectStatus } from '@/types';

export function CreateProjectModal({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { addProject } = useWorkspace();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [languages, setLanguages] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }
    setSubmitting(true);
    const input = {
      name: name.trim(),
      slug: slugify(name),
      description: description.trim(),
      status,
      languages: languages
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean),
    };
    try {
      const project = await createProject(input);
      addProject(project);
      setName('');
      setDescription('');
      setLanguages('');
      setStatus('active');
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => onOpenChange(false)}>
      <div
        className="w-full max-w-md rounded-md border border-border bg-elevated shadow-xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-[13px] font-semibold text-foreground">Create project</h2>
          <button
            onClick={() => onOpenChange(false)}
            className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-surface hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3 p-4">
          <div>
            <label htmlFor="proj-name" className="mb-1 block text-[11px] text-secondary-foreground">
              Name
            </label>
            <input
              id="proj-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Atlas API Platform"
              className="h-8 w-full rounded-sm border border-border bg-surface px-2.5 text-[12px] text-foreground placeholder:text-muted-foreground focus:border-[#7C9EFF66] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="proj-desc" className="mb-1 block text-[11px] text-secondary-foreground">
              Description
            </label>
            <textarea
              id="proj-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="What does this project do?"
              className="w-full rounded-sm border border-border bg-surface px-2.5 py-1.5 text-[12px] text-foreground placeholder:text-muted-foreground focus:border-[#7C9EFF66] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="proj-langs" className="mb-1 block text-[11px] text-secondary-foreground">
              Languages (comma separated)
            </label>
            <input
              id="proj-langs"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder="TypeScript, Go"
              className="h-8 w-full rounded-sm border border-border bg-surface px-2.5 font-mono text-[12px] text-foreground placeholder:text-muted-foreground focus:border-[#7C9EFF66] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="proj-status" className="mb-1 block text-[11px] text-secondary-foreground">
              Status
            </label>
            <select
              id="proj-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="h-8 w-full rounded-sm border border-border bg-surface px-2 text-[12px] text-foreground focus:border-[#7C9EFF66] focus:outline-none"
            >
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          {error && <p className="text-[11px] text-[#F85149]">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-7 rounded-sm border border-border px-3 text-[12px] text-secondary-foreground hover:bg-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-7 rounded-sm bg-[#7C9EFF] px-3 text-[12px] font-medium text-[#0D0F12] hover:bg-[#93AEFF] disabled:opacity-60"
            >
              {submitting ? 'Creating…' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
