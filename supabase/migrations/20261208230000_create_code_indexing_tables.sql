/*
  DevSync Code Indexing

  Tables:
  1. repository_files
  2. code_chunks
  3. code_index_jobs

  This migration extends the existing DevSync database.
  Existing tables are not modified.
*/


-- =====================================================
-- 1. REPOSITORY FILES
-- =====================================================

CREATE TABLE IF NOT EXISTS repository_files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    repository_id uuid NOT NULL
        REFERENCES repositories(id) ON DELETE CASCADE,

    file_path text NOT NULL,

    language text NOT NULL DEFAULT 'unknown',

    github_blob_sha text,

    content_hash text,

    size_bytes bigint NOT NULL DEFAULT 0,

    last_indexed_commit_sha text,

    indexing_status text NOT NULL DEFAULT 'pending'
        CHECK (
            indexing_status IN (
                'pending',
                'indexed',
                'failed',
                'skipped'
            )
        ),

    indexed_at timestamptz,

    error_message text,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT repository_files_unique_path
        UNIQUE (repository_id, file_path)
);


-- =====================================================
-- 2. CODE CHUNKS
-- =====================================================

CREATE TABLE IF NOT EXISTS code_chunks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    repository_id uuid NOT NULL
        REFERENCES repositories(id) ON DELETE CASCADE,

    file_id uuid NOT NULL
        REFERENCES repository_files(id) ON DELETE CASCADE,

    chunk_index integer NOT NULL,

    chunk_type text NOT NULL DEFAULT 'code',

    symbol_name text,

    symbol_type text,

    language text NOT NULL DEFAULT 'unknown',

    start_line integer NOT NULL DEFAULT 1,

    end_line integer NOT NULL DEFAULT 1,

    content text NOT NULL,

    content_hash text NOT NULL,

    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT code_chunks_unique_index
        UNIQUE (file_id, chunk_index),

    CONSTRAINT code_chunks_valid_lines
        CHECK (start_line > 0 AND end_line >= start_line)
);


-- =====================================================
-- 3. CODE INDEXING JOBS
-- =====================================================

CREATE TABLE IF NOT EXISTS code_index_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    repository_id uuid NOT NULL
        REFERENCES repositories(id) ON DELETE CASCADE,

    branch text NOT NULL,

    commit_sha text,

    status text NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'running',
                'completed',
                'failed',
                'cancelled'
            )
        ),

    total_files integer NOT NULL DEFAULT 0,

    processed_files integer NOT NULL DEFAULT 0,

    failed_files integer NOT NULL DEFAULT 0,

    skipped_files integer NOT NULL DEFAULT 0,

    error_message text,

    started_at timestamptz,

    completed_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now()
);


-- =====================================================
-- 4. INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_repository_files_repository
ON repository_files(repository_id);

CREATE INDEX IF NOT EXISTS idx_repository_files_status
ON repository_files(indexing_status);

CREATE INDEX IF NOT EXISTS idx_repository_files_blob_sha
ON repository_files(github_blob_sha);

CREATE INDEX IF NOT EXISTS idx_code_chunks_repository
ON code_chunks(repository_id);

CREATE INDEX IF NOT EXISTS idx_code_chunks_file
ON code_chunks(file_id);

CREATE INDEX IF NOT EXISTS idx_code_chunks_language
ON code_chunks(language);

CREATE INDEX IF NOT EXISTS idx_code_chunks_symbol
ON code_chunks(symbol_name);

CREATE INDEX IF NOT EXISTS idx_code_index_jobs_repository
ON code_index_jobs(repository_id);

CREATE INDEX IF NOT EXISTS idx_code_index_jobs_status
ON code_index_jobs(status);


-- =====================================================
-- 5. ROW LEVEL SECURITY
-- Prototype configuration matching existing tables.
-- =====================================================

ALTER TABLE repository_files ENABLE ROW LEVEL SECURITY;

ALTER TABLE code_chunks ENABLE ROW LEVEL SECURITY;

ALTER TABLE code_index_jobs ENABLE ROW LEVEL SECURITY;


-- Repository files

GRANT SELECT, INSERT, UPDATE, DELETE
ON repository_files TO anon, authenticated;

DROP POLICY IF EXISTS repository_files_select ON repository_files;
CREATE POLICY repository_files_select
ON repository_files FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS repository_files_insert ON repository_files;
CREATE POLICY repository_files_insert
ON repository_files FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS repository_files_update ON repository_files;
CREATE POLICY repository_files_update
ON repository_files FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS repository_files_delete ON repository_files;
CREATE POLICY repository_files_delete
ON repository_files FOR DELETE
TO anon, authenticated
USING (true);


-- Code chunks

GRANT SELECT, INSERT, UPDATE, DELETE
ON code_chunks TO anon, authenticated;

DROP POLICY IF EXISTS code_chunks_select ON code_chunks;
CREATE POLICY code_chunks_select
ON code_chunks FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS code_chunks_insert ON code_chunks;
CREATE POLICY code_chunks_insert
ON code_chunks FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS code_chunks_update ON code_chunks;
CREATE POLICY code_chunks_update
ON code_chunks FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS code_chunks_delete ON code_chunks;
CREATE POLICY code_chunks_delete
ON code_chunks FOR DELETE
TO anon, authenticated
USING (true);


-- Code indexing jobs

GRANT SELECT, INSERT, UPDATE, DELETE
ON code_index_jobs TO anon, authenticated;

DROP POLICY IF EXISTS code_index_jobs_select ON code_index_jobs;
CREATE POLICY code_index_jobs_select
ON code_index_jobs FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS code_index_jobs_insert ON code_index_jobs;
CREATE POLICY code_index_jobs_insert
ON code_index_jobs FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS code_index_jobs_update ON code_index_jobs;
CREATE POLICY code_index_jobs_update
ON code_index_jobs FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS code_index_jobs_delete ON code_index_jobs;
CREATE POLICY code_index_jobs_delete
ON code_index_jobs FOR DELETE
TO anon, authenticated
USING (true);
