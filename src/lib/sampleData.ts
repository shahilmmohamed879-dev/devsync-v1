import type {
  ActivityEvent,
  DocFinding,
  MemoryEntry,
  Project,
  Repository,
} from '@/types';

export const sampleProjects: Project[] = [
  {
    id: '11111111-1111-1111-1111-111111111101',
    name: 'Atlas API Platform',
    slug: 'atlas-api',
    description: 'Multi-tenant REST and GraphQL platform powering customer-facing integrations.',
    status: 'active',
    languages: ['TypeScript', 'Go', 'Python'],
    created_at: '2025-03-14T09:00:00Z',
    last_modified: new Date(Date.now() - 2 * 3600_000).toISOString(),
  },
  {
    id: '11111111-1111-1111-1111-111111111102',
    name: 'Orbit Web Client',
    slug: 'orbit-web',
    description: 'React dashboard for the Atlas platform with real-time analytics.',
    status: 'active',
    languages: ['TypeScript', 'CSS'],
    created_at: '2025-05-02T09:00:00Z',
    last_modified: new Date(Date.now() - 24 * 3600_000).toISOString(),
  },
  {
    id: '11111111-1111-1111-1111-111111111103',
    name: 'Hermes Worker',
    slug: 'hermes-worker',
    description: 'Background job runner handling webhooks, exports and notifications.',
    status: 'paused',
    languages: ['Python', 'Rust'],
    created_at: '2025-01-20T09:00:00Z',
    last_modified: new Date(Date.now() - 6 * 24 * 3600_000).toISOString(),
  },
];

export const sampleRepositories: Repository[] = [
  {
    id: '22222222-2222-2222-2222-222222222201',
    project_id: '11111111-1111-1111-1111-111111111101',
    name: 'atlas-api',
    provider: 'github',
    default_branch: 'main',
    language: 'TypeScript',
    status: 'connected',
    last_commit_message: 'feat: add rate-limit headers to gateway',
    last_commit_at: new Date(Date.now() - 3 * 3600_000).toISOString(),
    created_at: '2025-03-14T09:00:00Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222202',
    project_id: '11111111-1111-1111-1111-111111111101',
    name: 'atlas-gateway',
    provider: 'github',
    default_branch: 'main',
    language: 'Go',
    status: 'connected',
    last_commit_message: 'fix: retry idempotency on webhook dispatch',
    last_commit_at: new Date(Date.now() - 9 * 3600_000).toISOString(),
    created_at: '2025-04-01T09:00:00Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222203',
    project_id: '11111111-1111-1111-1111-111111111102',
    name: 'orbit-web',
    provider: 'github',
    default_branch: 'develop',
    language: 'TypeScript',
    status: 'syncing',
    last_commit_message: 'chore: upgrade charting library',
    last_commit_at: new Date(Date.now() - 2 * 24 * 3600_000).toISOString(),
    created_at: '2025-05-02T09:00:00Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222204',
    project_id: '11111111-1111-1111-1111-111111111103',
    name: 'hermes-worker',
    provider: 'github',
    default_branch: 'main',
    language: 'Python',
    status: 'connected',
    last_commit_message: 'refactor: split queue consumers',
    last_commit_at: new Date(Date.now() - 6 * 24 * 3600_000).toISOString(),
    created_at: '2025-01-20T09:00:00Z',
  },
];

export const sampleActivity: ActivityEvent[] = [
  {
    id: '33333333-3333-3333-3333-333333333301',
    project_id: '11111111-1111-1111-1111-111111111101',
    kind: 'commit',
    title: 'feat: add rate-limit headers to gateway',
    detail: 'atlas-gateway · main · Mara Lindqvist',
    created_at: new Date(Date.now() - 3 * 3600_000).toISOString(),
  },
  {
    id: '33333333-3333-3333-3333-333333333302',
    project_id: '11111111-1111-1111-1111-111111111101',
    kind: 'ai_analysis',
    title: 'Codebase analysis completed',
    detail: '42 files scanned, 3 architecture notes generated',
    created_at: new Date(Date.now() - 5 * 3600_000).toISOString(),
  },
  {
    id: '33333333-3333-3333-3333-333333333303',
    project_id: '11111111-1111-1111-1111-111111111102',
    kind: 'documentation',
    title: 'ARCHITECTURE.md updated',
    detail: 'Section "Rendering pipeline" rewritten',
    created_at: new Date(Date.now() - 24 * 3600_000).toISOString(),
  },
  {
    id: '33333333-3333-3333-3333-333333333304',
    project_id: '11111111-1111-1111-1111-111111111102',
    kind: 'commit',
    title: 'chore: upgrade charting library',
    detail: 'orbit-web · develop · Tomas Beck',
    created_at: new Date(Date.now() - 2 * 24 * 3600_000).toISOString(),
  },
  {
    id: '33333333-3333-3333-3333-333333333305',
    project_id: '11111111-1111-1111-1111-111111111103',
    kind: 'repository',
    title: 'Branch protection rule changed',
    detail: 'hermes-worker · require 2 approvals on main',
    created_at: new Date(Date.now() - 3 * 24 * 3600_000).toISOString(),
  },
  {
    id: '33333333-3333-3333-3333-333333333306',
    project_id: '11111111-1111-1111-1111-111111111101',
    kind: 'commit',
    title: 'fix: retry idempotency on webhook dispatch',
    detail: 'atlas-api · main · Priya Raman',
    created_at: new Date(Date.now() - 9 * 3600_000).toISOString(),
  },
];

export const sampleFindings: DocFinding[] = [
  {
    id: '44444444-4444-4444-4444-444444444401',
    project_id: '11111111-1111-1111-1111-111111111101',
    file_path: 'README.md',
    issue: 'Database mismatch',
    category: 'Accuracy',
    severity: 'high',
    status: 'open',
    explanation:
      'README documents PostgreSQL 13 as the required version, but the platform has run on PostgreSQL 16 since the March infrastructure migration. New contributors following the README will initialise an incompatible local database.',
    evidence:
      'README.md line 48: "Requires PostgreSQL 13+". docker/infra/prod.tf line 12: engine_version = "16.3"',
    conflicting_doc: 'ARCHITECTURE.md — Data layer section',
    suggested_fix:
      'Update README to "Requires PostgreSQL 16+" and note the managed instance fleet in the infrastructure table.',
    created_at: new Date(Date.now() - 12 * 3600_000).toISOString(),
  },
  {
    id: '44444444-4444-4444-4444-444444444402',
    project_id: '11111111-1111-1111-1111-111111111101',
    file_path: 'API.md',
    issue: 'Outdated endpoint',
    category: 'Freshness',
    severity: 'medium',
    status: 'in_review',
    explanation:
      'API.md still documents the deprecated `POST /v1/exports` synchronous endpoint that was removed in v2.4. The replacement async endpoint `POST /v2/export-jobs` is not documented anywhere.',
    evidence:
      'grep -r "v1/exports" docs/ → 2 matches. CHANGELOG.md v2.4.0: "Removed synchronous exports."',
    conflicting_doc: 'CHANGELOG.md — v2.4.0',
    suggested_fix:
      'Replace the v1/exports section with documentation for `POST /v2/export-jobs`, including the polling contract and webhook completion event.',
    created_at: new Date(Date.now() - 2 * 24 * 3600_000).toISOString(),
  },
  {
    id: '44444444-4444-4444-4444-444444444403',
    project_id: '11111111-1111-1111-1111-111111111102',
    file_path: 'ARCHITECTURE.md',
    issue: 'Missing service description',
    category: 'Coverage',
    severity: 'low',
    status: 'open',
    explanation:
      'ARCHITECTURE.md describes six of the seven runtime services. The new `realtime-collector` service added in October has no section.',
    evidence:
      'Directory services/realtime-collector/ exists with no matching heading in ARCHITECTURE.md.',
    conflicting_doc: 'README.md — Service overview table',
    suggested_fix:
      'Add a "Realtime Collector" section describing its ingestion role, event shape and failure modes.',
    created_at: new Date(Date.now() - 3 * 24 * 3600_000).toISOString(),
  },
  {
    id: '44444444-4444-4444-4444-444444444404',
    project_id: '11111111-1111-1111-1111-111111111103',
    file_path: 'OPERATIONS.md',
    issue: 'Broken runbook reference',
    category: 'Integrity',
    severity: 'medium',
    status: 'open',
    explanation:
      'OPERATIONS.md references runbook/runbook-webhooks.md, which no longer exists after the docs reorganisation. The link in the alerting section 404s.',
    evidence:
      'Link target docs/runbook/runbook-webhooks.md not found. Current runbooks live under docs/runbooks/.',
    conflicting_doc: 'docs/runbooks/index.md',
    suggested_fix:
      'Update the link to docs/runbooks/webhook-delivery.md and re-verify the remaining runbook links.',
    created_at: new Date(Date.now() - 4 * 24 * 3600_000).toISOString(),
  },
  {
    id: '44444444-4444-4444-4444-444444444405',
    project_id: '11111111-1111-1111-1111-111111111101',
    file_path: 'ARCHITECTURE.md',
    issue: 'Conflicting auth flow description',
    category: 'Accuracy',
    severity: 'high',
    status: 'open',
    explanation:
      'ARCHITECTURE.md states authentication uses opaque session tokens, while SECURITY.md and the gateway implementation use short-lived JWTs with a refresh rotation. The two documents contradict each other.',
    evidence:
      'ARCHITECTURE.md §6: "opaque session tokens". SECURITY.md §2: "RS256 JWT, 15-minute TTL, rotating refresh token."',
    conflicting_doc: 'SECURITY.md — Authentication',
    suggested_fix:
      'Rewrite ARCHITECTURE.md §6 to describe the JWT + refresh rotation flow and link to SECURITY.md for key management.',
    created_at: new Date(Date.now() - 6 * 3600_000).toISOString(),
  },
];

export const sampleMemory: MemoryEntry[] = [
  {
    id: '55555555-5555-5555-5555-555555555501',
    project_id: '11111111-1111-1111-1111-111111111101',
    category: 'requirement',
    title: 'Multi-tenant isolation',
    content:
      'All customer data must be isolated at the row level. Tenant context is resolved from the verified JWT claim `tenant_id` in the gateway before any downstream service sees the request.',
    created_at: new Date(Date.now() - 30 * 24 * 3600_000).toISOString(),
  },
  {
    id: '55555555-5555-5555-5555-555555555502',
    project_id: '11111111-1111-1111-1111-111111111101',
    category: 'decision',
    title: 'Adopt event-driven webhook dispatch',
    content:
      'Chose a durable queue with at-least-once delivery over direct HTTP fan-out. Consumers must be idempotent; delivery order is not guaranteed across tenants.',
    created_at: new Date(Date.now() - 21 * 24 * 3600_000).toISOString(),
  },
  {
    id: '55555555-5555-5555-5555-555555555503',
    project_id: '11111111-1111-1111-1111-111111111101',
    category: 'note',
    title: 'Gateway connection pool sizing',
    content:
      'Pool size 40 per instance measured best under load testing. Above 60 the managed Postgres saturates at 400 connections before CPU.',
    created_at: new Date(Date.now() - 14 * 24 * 3600_000).toISOString(),
  },
  {
    id: '55555555-5555-5555-5555-555555555504',
    project_id: '11111111-1111-1111-1111-111111111102',
    category: 'milestone',
    title: 'Analytics v1 shipped',
    content:
      'Realtime analytics panels released to all tenants on schedule. Next milestone: saved dashboard layouts.',
    created_at: new Date(Date.now() - 10 * 24 * 3600_000).toISOString(),
  },
  {
    id: '55555555-5555-5555-5555-555555555505',
    project_id: '11111111-1111-1111-1111-111111111101',
    category: 'conversation',
    title: 'Review: export job timeouts',
    content:
      'Decision from the reliability review: export jobs longer than 10 minutes are moved to cold storage and the job is marked partial rather than failed.',
    created_at: new Date(Date.now() - 7 * 24 * 3600_000).toISOString(),
  },
  {
    id: '55555555-5555-5555-5555-555555555506',
    project_id: '11111111-1111-1111-1111-111111111103',
    category: 'specification',
    title: 'Hermes worker v2',
    content:
      'Split the monolithic worker into per-queue consumers with independent autoscaling. Target p95 queue latency under 5 seconds.',
    created_at: new Date(Date.now() - 4 * 24 * 3600_000).toISOString(),
  },
];
