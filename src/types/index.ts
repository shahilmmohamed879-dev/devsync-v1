export type ProjectStatus = 'active' | 'paused' | 'archived';

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: ProjectStatus;
  languages: string[];
  created_at: string;
  last_modified: string;
}

export type RepositoryStatus = 'connected' | 'syncing' | 'error';

export interface Repository {
  id: string;
  project_id: string | null;
  name: string;
  provider: string;
  default_branch: string;
  language: string;
  status: RepositoryStatus;
  last_commit_message: string;
  last_commit_at: string;
  created_at: string;
}

export type ActivityKind = 'commit' | 'repository' | 'ai_analysis' | 'documentation';

export interface ActivityEvent {
  id: string;
  project_id: string | null;
  kind: ActivityKind;
  title: string;
  detail: string;
  created_at: string;
}

export type FindingSeverity = 'high' | 'medium' | 'low';
export type FindingStatus = 'open' | 'in_review' | 'resolved';

export interface DocFinding {
  id: string;
  project_id: string | null;
  file_path: string;
  issue: string;
  category: string;
  severity: FindingSeverity;
  status: FindingStatus;
  explanation: string;
  evidence: string;
  conflicting_doc: string;
  suggested_fix: string;
  created_at: string;
}

export type MemoryCategory =
  | 'requirement'
  | 'decision'
  | 'note'
  | 'conversation'
  | 'milestone'
  | 'specification';

export interface MemoryEntry {
  id: string;
  project_id: string | null;
  category: MemoryCategory;
  title: string;
  content: string;
  created_at: string;
}

export interface NewProjectInput {
  name: string;
  slug: string;
  description: string;
  status: ProjectStatus;
  languages: string[];
}
