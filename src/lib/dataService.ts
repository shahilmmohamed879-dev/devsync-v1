import { supabase, isBackendConnected } from './supabaseClient';

import {
  sampleProjects,
  sampleRepositories,
  sampleActivity,
  sampleFindings,
  sampleMemory,
} from './sampleData';

import type {
  ActivityEvent,
  DocFinding,
  MemoryEntry,
  NewProjectInput,
  Project,
  Repository,
} from '@/types';

export type BackendStatus = 'connected' | 'sample' | 'loading';

interface DataSnapshot {
  projects: Project[];
  repositories: Repository[];
  activity: ActivityEvent[];
  findings: DocFinding[];
  memory: MemoryEntry[];
}

export interface GitHubRepositoryInput {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  private: boolean;
  language: string | null;
  default_branch: string;
  updated_at: string;
}

async function loadFromBackend(): Promise<DataSnapshot> {
  if (!supabase) {
    throw new Error('Backend not configured');
  }

  const [
    projects,
    repositories,
    activity,
    findings,
    memory,
  ] = await Promise.all([
    supabase.from('projects').select('*').order('last_modified', { ascending: false }),
    supabase.from('repositories').select('*').order('last_commit_at', { ascending: false }),
    supabase.from('activity_events').select('*').order('created_at', { ascending: false }),
    supabase.from('doc_findings').select('*').order('created_at', { ascending: false }),
    supabase.from('memory_entries').select('*').order('created_at', { ascending: false }),
  ]);

  const errors = [
    projects.error,
    repositories.error,
    activity.error,
    findings.error,
    memory.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors.map((e) => e!.message).join('; '));
  }

  return {
    projects: (projects.data ?? []) as Project[],
    repositories: (repositories.data ?? []) as Repository[],
    activity: (activity.data ?? []) as ActivityEvent[],
    findings: (findings.data ?? []) as DocFinding[],
    memory: (memory.data ?? []) as MemoryEntry[],
  };
}

export async function fetchData(): Promise<{
  snapshot: DataSnapshot;
  status: BackendStatus;
  error: string | null;
}> {
  if (isBackendConnected) {
    try {
      const snapshot = await loadFromBackend();

      return {
        snapshot,
        status: 'connected',
        error: null,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown database error';

      return {
        snapshot: buildSampleSnapshot(),
        status: 'sample',
        error: message,
      };
    }
  }

  return {
    snapshot: buildSampleSnapshot(),
    status: 'sample',
    error: null,
  };
}

function buildSampleSnapshot(): DataSnapshot {
  return {
    projects: sampleProjects,
    repositories: sampleRepositories,
    activity: sampleActivity,
    findings: sampleFindings,
    memory: sampleMemory,
  };
}

// NEW: Persist GitHub repositories in Supabase.
export async function syncGitHubRepositories(
  githubRepositories: GitHubRepositoryInput[],
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const rows = githubRepositories.map((repo) => ({
    github_id: repo.id,
    name: repo.full_name,
    provider: 'github',
    default_branch: repo.default_branch,
    language: repo.language || '',
    status: 'connected',
    project_id: null,
    last_commit_message: 'Repository synchronized from GitHub',
    last_commit_at: repo.updated_at,
    html_url: repo.html_url,
    is_private: repo.private,
    github_updated_at: repo.updated_at,
  }));

  if (rows.length === 0) {
    return;
  }

  const { error } = await supabase
    .from('repositories')
    .upsert(rows, {
      onConflict: 'github_id',
    });

  if (error) {
    throw new Error(`Repository synchronization failed: ${error.message}`);
  }
}

export async function createProject(
  input: NewProjectInput,
): Promise<Project> {
  const project: Project = {
    id: crypto.randomUUID(),
    ...input,
    created_at: new Date().toISOString(),
    last_modified: new Date().toISOString(),
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('projects')
      .insert(input)
      .select()
      .single();

    if (error) throw new Error(error.message);

    return data as Project;
  }

  return project;
}

export async function updateProjectStatus(
  id: string,
  status: Project['status'],
): Promise<void> {
  if (supabase) {
    const { error } = await supabase
      .from('projects')
      .update({
        status,
        last_modified: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) throw new Error(error.message);
  }
}

export async function deleteProject(id: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', id);

    if (error) throw new Error(error.message);
  }
}

export async function updateFindingStatus(
  id: string,
  status: DocFinding['status'],
): Promise<void> {
  if (supabase) {
    const { error } = await supabase
      .from('doc_findings')
      .update({ status })
      .eq('id', id);

    if (error) throw new Error(error.message);
  }
}