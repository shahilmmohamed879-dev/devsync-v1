import { CreateProjectModal } from './Projects/CreateProjectModal';
import { ProjectTable } from './Projects/ProjectTable';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';
import { LoadingRows } from '@/components/common/Panel';
import { Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ProjectStatus } from '@/types';

export default function ProjectsPage() {
  const { projects, loading } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');

  useEffect(() => {
    if (searchParams.get('new') === '1') setCreateOpen(true);
  }, [searchParams]);

  const closeCreate = () => {
    setCreateOpen(false);
    if (searchParams.get('new')) setSearchParams({}, { replace: true });
  };

  const languages = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => p.languages.forEach((l) => set.add(l)));
    return Array.from(set).sort();
  }, [projects]);

  const filtered = projects.filter((p) => {
    const matchesQuery =
      query === '' ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchesLanguage = languageFilter === 'all' || p.languages.includes(languageFilter);
    return matchesQuery && matchesStatus && matchesLanguage;
  });

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Every project gets an isolated context for analysis, memory and AI assistance."
        actions={
          <button
            onClick={() => setCreateOpen(true)}
            className="flex h-7 items-center gap-1.5 rounded-sm bg-[#7C9EFF] px-2.5 text-[12px] font-medium text-[#0D0F12] hover:bg-[#93AEFF]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} /> New Project
          </button>
        }
      />
      <PageBody>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative h-7 min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects…"
              className="h-7 w-full rounded-sm border border-border bg-surface pl-7 pr-2 text-[12px] text-foreground placeholder:text-muted-foreground focus:border-[#7C9EFF66] focus:outline-none"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-7 w-[140px] rounded-sm border-border bg-surface text-[12px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all" className="text-[12px]">All statuses</SelectItem>
              <SelectItem value="active" className="text-[12px]">Active</SelectItem>
              <SelectItem value="paused" className="text-[12px]">Paused</SelectItem>
              <SelectItem value="archived" className="text-[12px]">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Select value={languageFilter} onValueChange={setLanguageFilter}>
            <SelectTrigger className="h-7 w-[150px] rounded-sm border-border bg-surface text-[12px]">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all" className="text-[12px]">All languages</SelectItem>
              {languages.map((l) => (
                <SelectItem key={l} value={l} className="text-[12px]">
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <LoadingRows rows={5} />
        ) : (
          <ProjectTable projects={filtered} />
        )}
      </PageBody>

      <CreateProjectModal open={createOpen} onOpenChange={(v) => (v ? setCreateOpen(true) : closeCreate())} />
    </div>
  );
}
