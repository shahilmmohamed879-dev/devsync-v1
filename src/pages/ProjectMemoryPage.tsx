import { useEffect, useMemo, useState } from 'react';
import {
  BrainCircuit,
  Check,
  Clock,
  FileText,
  FolderGit2,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  X,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';

import { useWorkspace } from '@/contexts/WorkspaceContext';
import { supabase } from '@/lib/supabaseClient';

interface MemoryEntry {
  id: string;
  project_id: string;
  category: string;
  title: string;
  content: string;
  created_at: string;
}

interface MemoryProposal {
  category: string;
  title: string;
  description?: string;
  content?: string;
  evidence_files?: string[];
  confidence?: number;
}

const API_BASE = 'http://localhost:8000';

const categories = [
  'all',
  'architecture',
  'decision',
  'requirement',
  'implementation',
  'issue',
  'general',
];

function formatDate(value: string) {
  if (!value) return '';

  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function categoryLabel(value: string) {
  return value.replace(/_/g, ' ');
}

export default function ProjectMemoryPage() {
  const {
    repositories,
    projects,
    memory,
    loading: workspaceLoading,
    refresh,
  } = useWorkspace();

  const [selectedRepositoryId, setSelectedRepositoryId] =
    useState('');

  const [selectedCategory, setSelectedCategory] =
    useState('all');

  const [searchQuery, setSearchQuery] = useState('');

  const [proposals, setProposals] =
    useState<MemoryProposal[]>([]);

  const [generating, setGenerating] = useState(false);

  const [savingIndex, setSavingIndex] =
    useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);

  const [success, setSuccess] = useState<string | null>(null);

  // Show every repository stored in Supabase.
  const availableRepositories = repositories ?? [];

  // Select the first available repository after initial loading.
  useEffect(() => {
    if (workspaceLoading) return;

    setSelectedRepositoryId((current) => {
      if (
        current &&
        availableRepositories.some(
          (repository) => repository.id === current,
        )
      ) {
        return current;
      }

      return availableRepositories[0]?.id ?? '';
    });
  }, [availableRepositories, workspaceLoading]);

  const selectedRepository = availableRepositories.find(
    (repository) => repository.id === selectedRepositoryId,
  );

  // Memory entries belong to projects, not GitHub repository IDs.
  const selectedProjectId =
    selectedRepository?.project_id ?? '';

  const selectedProject = projects.find(
    (project) => project.id === selectedProjectId,
  );

  const projectMemories = useMemo(() => {
    if (!selectedProjectId) return [];

    return (memory as MemoryEntry[]).filter(
      (entry) => entry.project_id === selectedProjectId,
    );
  }, [memory, selectedProjectId]);

  const filteredMemories = useMemo(() => {
    let result = projectMemories;

    if (selectedCategory !== 'all') {
      result = result.filter(
        (entry) =>
          entry.category?.toLowerCase() === selectedCategory,
      );
    }

    const query = searchQuery.trim().toLowerCase();

    if (query) {
      result = result.filter(
        (entry) =>
          entry.title?.toLowerCase().includes(query) ||
          entry.content?.toLowerCase().includes(query) ||
          entry.category?.toLowerCase().includes(query),
      );
    }

    return result;
  }, [projectMemories, selectedCategory, searchQuery]);

  const handleRepositoryChange = (repositoryId: string) => {
    setSelectedRepositoryId(repositoryId);
    setProposals([]);
    setError(null);
    setSuccess(null);
    setSelectedCategory('all');
    setSearchQuery('');
  };

  // Generate memory proposals using the existing FastAPI endpoint.
  const generateMemories = async () => {
    if (!selectedRepository) {
      setError('Please select a repository first.');
      return;
    }

    if (!selectedProjectId) {
      setError(
        'This repository is not linked to a DevSync project.',
      );
      return;
    }

    setGenerating(true);
    setError(null);
    setSuccess(null);
    setProposals([]);

    try {
      const response = await fetch(
        `${API_BASE}/api/memory/extract`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            project_id: selectedProjectId,
            repository_id: selectedRepository.id,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === 'string'
            ? result.detail
            : 'Memory generation failed.',
        );
      }

      const extracted =
        result.proposals ??
        result.memories ??
        result.suggestions ??
        [];

      if (!Array.isArray(extracted)) {
        throw new Error(
          'Unexpected response from the memory extraction API.',
        );
      }

      setProposals(extracted);

      setSuccess(
        extracted.length
          ? `Generated ${extracted.length} memory proposals. Review them below.`
          : 'Analysis completed. No new memory proposals were generated.',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate project memories.',
      );
    } finally {
      setGenerating(false);
    }
  };

  // Approve and persist a proposed memory.
  const approveProposal = async (
    proposal: MemoryProposal,
    index: number,
  ) => {
    if (!selectedProjectId) {
      setError('Select a repository linked to a project first.');
      return;
    }

    const content =
      proposal.content || proposal.description || '';

    if (!proposal.title || !content) {
      setError('The proposal is missing its title or content.');
      return;
    }

    // The existing Supabase client is nullable.
    const client = supabase;

    if (!client) {
      setError(
        'Supabase is not configured. Check your environment variables.',
      );
      return;
    }

    setSavingIndex(index);
    setError(null);

    try {
      const { error: insertError } = await client
        .from('memory_entries')
        .insert({
          project_id: selectedProjectId,
          category: proposal.category || 'general',
          title: proposal.title,
          content,
        });

      if (insertError) {
        throw insertError;
      }

      setProposals((previous) =>
        previous.filter(
          (_, proposalIndex) => proposalIndex !== index,
        ),
      );

      setSuccess(`Saved memory: ${proposal.title}`);

      await refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save this memory.',
      );
    } finally {
      setSavingIndex(null);
    }
  };

  const rejectProposal = (index: number) => {
    setProposals((previous) =>
      previous.filter(
        (_, proposalIndex) => proposalIndex !== index,
      ),
    );
  };

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BrainCircuit
              size={22}
              className="text-primary"
            />
            <h1 className="text-xl font-semibold">
              Project Memory
            </h1>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            Persistent knowledge about your project's architecture,
            decisions, requirements and implementation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={workspaceLoading}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {/* Repository selector */}
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <FolderGit2
            size={18}
            className="text-primary"
          />
          <h2 className="text-sm font-semibold">
            Repository context
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <label
              htmlFor="memory-repository"
              className="mb-2 block text-xs font-medium text-muted-foreground"
            >
              Select repository
            </label>

            <div className="relative">
              <select
                id="memory-repository"
                value={selectedRepositoryId}
                onChange={(event) =>
                  handleRepositoryChange(event.target.value)
                }
                disabled={
                  workspaceLoading ||
                  availableRepositories.length === 0
                }
                className="h-10 w-full appearance-none rounded-lg border border-border bg-background px-3 pr-9 text-sm outline-none focus:border-primary disabled:opacity-50"
              >
                <option value="">
                  {workspaceLoading
                    ? 'Loading repositories...'
                    : availableRepositories.length === 0
                      ? 'No repositories available'
                      : 'Choose a repository'}
                </option>

                {availableRepositories.map((repository) => (
                  <option
                    key={repository.id}
                    value={repository.id}
                  >
                    {repository.name}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-3 text-muted-foreground"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void generateMemories()}
            disabled={
              generating ||
              !selectedRepository ||
              !selectedProjectId
            }
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? (
              <Loader2
                size={16}
                className="animate-spin"
              />
            ) : (
              <Sparkles size={16} />
            )}

            {generating ? 'Analyzing...' : 'Generate memories'}
          </button>
        </div>

        {selectedRepository && (
          <div className="mt-4 rounded-lg bg-muted/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium">
                  {selectedRepository.name}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  Project:{' '}
                  {selectedProject?.name ||
                    (selectedProjectId
                      ? 'Linked project'
                      : 'Not linked')}
                </p>
              </div>

              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                  selectedProjectId
                    ? 'bg-green-500/10 text-green-600'
                    : 'bg-yellow-500/10 text-yellow-600'
                }`}
              >
                {selectedProjectId
                  ? 'Project linked'
                  : 'Project not linked'}
              </span>
            </div>
          </div>
        )}

        {!workspaceLoading &&
          availableRepositories.length === 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Add or connect a repository from the Repositories page first.
            </p>
          )}
      </section>

      {/* Error notification */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-500">
          <AlertCircle
            size={16}
            className="mt-0.5 shrink-0"
          />

          <span className="flex-1">{error}</span>

          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Success notification */}
      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-500/20 bg-green-500/5 p-3 text-sm text-green-600">
          <Check
            size={16}
            className="mt-0.5 shrink-0"
          />

          <span className="flex-1">{success}</span>

          <button
            type="button"
            onClick={() => setSuccess(null)}
            aria-label="Dismiss success"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Proposed memories */}
      {proposals.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">
                Review proposed memories
              </h2>

              <p className="mt-1 text-xs text-muted-foreground">
                Only approved memories are permanently saved.
              </p>
            </div>

            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              {proposals.length} pending
            </span>
          </div>

          <div className="grid gap-3">
            {proposals.map((proposal, index) => (
              <article
                key={`${proposal.title}-${index}`}
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-medium capitalize text-primary">
                        {categoryLabel(
                          proposal.category || 'general',
                        )}
                      </span>

                      {typeof proposal.confidence === 'number' && (
                        <span className="text-[10px] text-muted-foreground">
                          Confidence:{' '}
                          {Math.round(
                            proposal.confidence <= 1
                              ? proposal.confidence * 100
                              : proposal.confidence,
                          )}
                          %
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold">
                      {proposal.title}
                    </h3>

                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                      {proposal.content || proposal.description}
                    </p>

                    {proposal.evidence_files &&
                      proposal.evidence_files.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {proposal.evidence_files.map((file) => (
                            <span
                              key={file}
                              className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-[10px] text-muted-foreground"
                            >
                              <FileText size={11} />
                              {file}
                            </span>
                          ))}
                        </div>
                      )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void approveProposal(proposal, index)
                      }
                      disabled={savingIndex !== null}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      {savingIndex === index ? (
                        <Loader2
                          size={13}
                          className="animate-spin"
                        />
                      ) : (
                        <Check size={13} />
                      )}
                      Approve
                    </button>

                    <button
                      type="button"
                      onClick={() => rejectProposal(index)}
                      disabled={savingIndex !== null}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50"
                    >
                      <X size={13} />
                      Reject
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Saved memories */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              Saved project knowledge
            </h2>

            <p className="mt-1 text-xs text-muted-foreground">
              Approved memories associated with the selected repository's project.
            </p>
          </div>

          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
            {filteredMemories.length} memories
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3 top-3 text-muted-foreground"
            />

            <input
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              placeholder="Search project memories..."
              className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(event) =>
              setSelectedCategory(event.target.value)
            }
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category === 'all'
                  ? 'All categories'
                  : categoryLabel(category)}
              </option>
            ))}
          </select>
        </div>

        {!selectedRepositoryId ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <FolderGit2
              size={30}
              className="mx-auto mb-3 text-muted-foreground"
            />

            <p className="text-sm font-medium">
              Select a repository
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              Choose a repository above to view its project's memories.
            </p>
          </div>
        ) : !selectedProjectId ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <AlertCircle
              size={28}
              className="mx-auto mb-3 text-yellow-500"
            />

            <p className="text-sm font-medium">
              Repository is not linked to a project
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              Link this repository to a DevSync project before using project memory.
            </p>
          </div>
        ) : filteredMemories.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <BrainCircuit
              size={32}
              className="mx-auto mb-3 text-muted-foreground"
            />

            <p className="text-sm font-medium">
              No saved memories found
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              Generate memories and approve useful proposals to build your project's knowledge base.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredMemories.map((entry) => (
              <article
                key={entry.id}
                className="rounded-xl border border-border bg-card p-4 transition hover:border-primary/40"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-medium capitalize text-primary">
                    <Tag size={11} />
                    {categoryLabel(entry.category || 'general')}
                  </span>

                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock size={11} />
                    {formatDate(entry.created_at)}
                  </span>
                </div>

                <h3 className="text-sm font-semibold">
                  {entry.title}
                </h3>

                <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
                  {entry.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}