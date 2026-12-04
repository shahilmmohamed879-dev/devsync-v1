# Project memory

## Product intent & audience

- DevSync: a developer-facing AI development environment with AI assistance, code editing, repository management, and project intelligence.
- Core modules: Dashboard, Projects, Repositories, Documentation Auditor, Project Memory, Project Advisor, AI Assistant, Code Workspace, Code Intelligence, Change Impact.
- Target audience: developers managing projects/repos who want AI-backed insight; production-quality expectations (see `.bolt/prompt`).

## Brand personality & voice

- Developer-tool aesthetic; professional, dense but scannable.
- Voice: honest and transparent — empty states explicitly say "backend not connected yet"; sample data labeled with yellow notices; no faked connections or AI output.

## Visual design & UX direction

- Three-column app shell: collapsible black left sidebar (Workspace / Intelligence / System sections), compact top bar, right context panel whose content changes per module and can be collapsed.
- Dark, GitHub-flavored visuals: repo tables with language, branch, commit, sync status.
- Interactions: project selector dropdown, global search, command palette (Cmd/Ctrl+K), modals, detail drawers/panes, filterable tables and cards, confirmation dialogs for deletes.
- Component library: shadcn/ui + Tailwind + Lucide React icons (per `.bolt/prompt` constraints).
- Tables are the dominant pattern (projects, repos, findings, activity feed); detail pane pattern for drill-downs.

## Decisions, constraints & rationale

- Vite + React SPA with router wiring across all pages; pages for Projects live in `src/pages/Projects/` subfolder.
- Projects persist to Supabase; created projects appear immediately.
- AI Assistant, Code Workspace, Code Intelligence, Change Impact ship as honest empty states pending backend/model wiring — placeholders exist but nothing fakes results.
- "Connect GitHub" button present but non-functional by design (no fake integration).
- Documentation Auditor: real findings table (file, issue, category, severity, status) with Open / In review / Resolved controls; detail pane shows explanation, conflicting doc, evidence, suggested fix.
- Project Memory: knowledge cards filterable by category. Project Advisor: recommendations with explicit Approve/Dismiss actions + suggested roadmap; nothing auto-applies.
- Build verified passing.

## Open questions & assumptions

- LLM backend choice and API wiring for the four AI-related modules — not yet connected.
- GitHub OAuth/integration approach and scope of real repo syncing.
- Supabase schema coverage beyond projects (repos, findings, memory, recommendations?) is unconfirmed.
- Sample/mock data currently seeds several modules; expected to be replaced by real data over time.