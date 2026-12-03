/*
# DevSync core tables

1. New Tables
- `projects` — software projects managed in DevSync: name, slug, description, status, programming languages, last modified.
- `repositories` — connected Git repositories (GitHub-style), linked to a project: name, default branch, language, last commit, sync status.
- `activity_events` — recent activity feed entries: commits, repository updates, AI analyses, documentation changes.
- `doc_findings` — documentation audit findings: file, issue, category, severity, status, explanation, evidence, suggested correction.
- `memory_entries` — project memory: requirements, architecture decisions, technical notes, important conversations, milestones, specifications.

2. Security
- RLS enabled on every table.
- Single-tenant app with no sign-in: CRUD granted to `anon` + `authenticated` with `USING (true)` / `WITH CHECK (true)` policies, because the data is intentionally shared within this single workspace.

3. Seed data
- Three sample projects, their repositories, activity, documentation findings and memory entries so a fresh install shows a realistic workspace. Rows use explicit stable UUIDs so a rebuild replays identically.
*/

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  languages text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_modified timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS repositories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  name text NOT NULL,
  provider text NOT NULL DEFAULT 'github',
  default_branch text NOT NULL DEFAULT 'main',
  language text NOT NULL DEFAULT 'TypeScript',
  status text NOT NULL DEFAULT 'connected',
  last_commit_message text NOT NULL DEFAULT '',
  last_commit_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  kind text NOT NULL,
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doc_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  issue text NOT NULL,
  category text NOT NULL,
  severity text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'open',
  explanation text NOT NULL DEFAULT '',
  evidence text NOT NULL DEFAULT '',
  conflicting_doc text NOT NULL DEFAULT '',
  suggested_fix text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memory_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  category text NOT NULL,
  title text NOT NULL,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE repositories ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE doc_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE memory_entries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON projects TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON repositories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON activity_events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON doc_findings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON memory_entries TO anon, authenticated;

DROP POLICY IF EXISTS "projects_select" ON projects;
CREATE POLICY "projects_select" ON projects FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "projects_insert" ON projects;
CREATE POLICY "projects_insert" ON projects FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "projects_update" ON projects;
CREATE POLICY "projects_update" ON projects FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "projects_delete" ON projects;
CREATE POLICY "projects_delete" ON projects FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "repositories_select" ON repositories;
CREATE POLICY "repositories_select" ON repositories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "repositories_insert" ON repositories;
CREATE POLICY "repositories_insert" ON repositories FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "repositories_update" ON repositories;
CREATE POLICY "repositories_update" ON repositories FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "repositories_delete" ON repositories;
CREATE POLICY "repositories_delete" ON repositories FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "activity_select" ON activity_events;
CREATE POLICY "activity_select" ON activity_events FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "activity_insert" ON activity_events;
CREATE POLICY "activity_insert" ON activity_events FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "activity_update" ON activity_events;
CREATE POLICY "activity_update" ON activity_events FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "activity_delete" ON activity_events;
CREATE POLICY "activity_delete" ON activity_events FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "findings_select" ON doc_findings;
CREATE POLICY "findings_select" ON doc_findings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "findings_insert" ON doc_findings;
CREATE POLICY "findings_insert" ON doc_findings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "findings_update" ON doc_findings;
CREATE POLICY "findings_update" ON doc_findings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "findings_delete" ON doc_findings;
CREATE POLICY "findings_delete" ON doc_findings FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "memory_select" ON memory_entries;
CREATE POLICY "memory_select" ON memory_entries FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "memory_insert" ON memory_entries;
CREATE POLICY "memory_insert" ON memory_entries FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "memory_update" ON memory_entries;
CREATE POLICY "memory_update" ON memory_entries FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "memory_delete" ON memory_entries;
CREATE POLICY "memory_delete" ON memory_entries FOR DELETE TO anon, authenticated USING (true);

INSERT INTO projects (id, name, slug, description, status, languages, last_modified) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Atlas API Platform', 'atlas-api', 'Multi-tenant REST and GraphQL platform powering customer-facing integrations.', 'active', ARRAY['TypeScript','Go','Python'], now() - interval '2 hours'),
  ('11111111-1111-1111-1111-111111111102', 'Orbit Web Client', 'orbit-web', 'React dashboard for the Atlas platform with real-time analytics.', 'active', ARRAY['TypeScript','CSS'], now() - interval '1 day'),
  ('11111111-1111-1111-1111-111111111103', 'Hermes Worker', 'hermes-worker', 'Background job runner handling webhooks, exports and notifications.', 'paused', ARRAY['Python','Rust'], now() - interval '6 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO repositories (id, project_id, name, provider, default_branch, language, status, last_commit_message, last_commit_at) VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101', 'atlas-api', 'github', 'main', 'TypeScript', 'connected', 'feat: add rate-limit headers to gateway', now() - interval '3 hours'),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', 'atlas-gateway', 'github', 'main', 'Go', 'connected', 'fix: retry idempotency on webhook dispatch', now() - interval '9 hours'),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111102', 'orbit-web', 'github', 'develop', 'TypeScript', 'syncing', 'chore: upgrade charting library', now() - interval '2 days'),
  ('22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111103', 'hermes-worker', 'github', 'main', 'Python', 'connected', 'refactor: split queue consumers', now() - interval '6 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO activity_events (id, project_id, kind, title, detail, created_at) VALUES
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', 'commit', 'feat: add rate-limit headers to gateway', 'atlas-gateway · main · Mara Lindqvist', now() - interval '3 hours'),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111101', 'ai_analysis', 'Codebase analysis completed', '42 files scanned, 3 architecture notes generated', now() - interval '5 hours'),
  ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111102', 'documentation', 'ARCHITECTURE.md updated', 'Section "Rendering pipeline" rewritten', now() - interval '1 day'),
  ('33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111102', 'commit', 'chore: upgrade charting library', 'orbit-web · develop · Tomas Beck', now() - interval '2 days'),
  ('33333333-3333-3333-3333-333333333305', '11111111-1111-1111-1111-111111111103', 'repository', 'Branch protection rule changed', 'hermes-worker · require 2 approvals on main', now() - interval '3 days'),
  ('33333333-3333-3333-3333-333333333306', '11111111-1111-1111-1111-111111111101', 'commit', 'fix: retry idempotency on webhook dispatch', 'atlas-api · main · Priya Raman', now() - interval '9 hours')
ON CONFLICT (id) DO NOTHING;

INSERT INTO doc_findings (id, project_id, file_path, issue, category, severity, status, explanation, evidence, conflicting_doc, suggested_fix) VALUES
  ('44444444-4444-4444-4444-444444444401', '11111111-1111-1111-1111-111111111101', 'README.md', 'Database mismatch', 'Accuracy', 'high', 'open', 'README documents PostgreSQL 13 as the required version, but the platform has run on PostgreSQL 16 since the March infrastructure migration. New contributors following the README will initialise an incompatible local database.', 'README.md line 48: "Requires PostgreSQL 13+". docker/infra/prod.tf line 12: engine_version = "16.3"', 'ARCHITECTURE.md — Data layer section', 'Update README to "Requires PostgreSQL 16+" and note the managed instance fleet in the infrastructure table.'),
  ('44444444-4444-4444-4444-444444444402', '11111111-1111-1111-1111-111111111101', 'API.md', 'Outdated endpoint', 'Freshness', 'medium', 'in_review', 'API.md still documents the deprecated `POST /v1/exports` synchronous endpoint that was removed in v2.4. The replacement async endpoint `POST /v2/export-jobs` is not documented anywhere.', 'grep -r "v1/exports" docs/ → 2 matches. CHANGELOG.md v2.4.0: "Removed synchronous exports."', 'CHANGELOG.md — v2.4.0', 'Replace the v1/exports section with documentation for `POST /v2/export-jobs`, including the polling contract and webhook completion event.'),
  ('44444444-4444-4444-4444-444444444403', '11111111-1111-1111-1111-111111111102', 'ARCHITECTURE.md', 'Missing service description', 'Coverage', 'low', 'open', 'ARCHITECTURE.md describes six of the seven runtime services. The new `realtime-collector` service added in October has no section.', 'Directory services/realtime-collector/ exists with no matching heading in ARCHITECTURE.md.', 'README.md — Service overview table', 'Add a "Realtime Collector" section describing its ingestion role, event shape and failure modes.'),
  ('44444444-4444-4444-4444-444444444404', '11111111-1111-1111-1111-111111111103', 'OPERATIONS.md', 'Broken runbook reference', 'Integrity', 'medium', 'open', 'OPERATIONS.md references runbook/runbook-webhooks.md, which no longer exists after the docs reorganisation. The link in the alerting section 404s.', 'Link target docs/runbook/runbook-webhooks.md not found. Current runbooks live under docs/runbooks/.', 'docs/runbooks/index.md', 'Update the link to docs/runbooks/webhook-delivery.md and re-verify the remaining runbook links.'),
  ('44444444-4444-4444-4444-444444444405', '11111111-1111-1111-1111-111111111101', 'ARCHITECTURE.md', 'Conflicting auth flow description', 'Accuracy', 'high', 'open', 'ARCHITECTURE.md states authentication uses opaque session tokens, while SECURITY.md and the gateway implementation use short-lived JWTs with a refresh rotation. The two documents contradict each other.', 'ARCHITECTURE.md §6: "opaque session tokens". SECURITY.md §2: "RS256 JWT, 15-minute TTL, rotating refresh token."', 'SECURITY.md — Authentication', 'Rewrite ARCHITECTURE.md §6 to describe the JWT + refresh rotation flow and link to SECURITY.md for key management.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO memory_entries (id, project_id, category, title, content, created_at) VALUES
  ('55555555-5555-5555-5555-555555555501', '11111111-1111-1111-1111-111111111101', 'requirement', 'Multi-tenant isolation', 'All customer data must be isolated at the row level. Tenant context is resolved from the verified JWT claim `tenant_id` in the gateway before any downstream service sees the request.', now() - interval '30 days'),
  ('55555555-5555-5555-5555-555555555502', '11111111-1111-1111-1111-111111111101', 'decision', 'Adopt event-driven webhook dispatch', 'Chose a durable queue with at-least-once delivery over direct HTTP fan-out. Consumers must be idempotent; delivery order is not guaranteed across tenants.', now() - interval '21 days'),
  ('55555555-5555-5555-5555-555555555503', '11111111-1111-1111-1111-111111111101', 'note', 'Gateway connection pool sizing', 'Pool size 40 per instance measured best under load testing. Above 60 the managed Postgres saturates at 400 connections before CPU.', now() - interval '14 days'),
  ('55555555-5555-5555-5555-555555555504', '11111111-1111-1111-1111-111111111102', 'milestone', 'Analytics v1 shipped', 'Realtime analytics panels released to all tenants on schedule. Next milestone: saved dashboard layouts.', now() - interval '10 days'),
  ('55555555-5555-5555-5555-555555555505', '11111111-1111-1111-1111-111111111101', 'conversation', 'Review: export job timeouts', 'Decision from the reliability review: export jobs longer than 10 minutes are moved to cold storage and the job is marked partial rather than failed.', now() - interval '7 days'),
  ('55555555-5555-5555-5555-555555555506', '11111111-1111-1111-1111-111111111103', 'specification', 'Hermes worker v2', 'Split the monolithic worker into per-queue consumers with independent autoscaling. Target p95 queue latency under 5 seconds.', now() - interval '4 days')
ON CONFLICT (id) DO NOTHING;