import hashlib
from pathlib import PurePosixPath
from typing import Any

import httpx

from app.core.config import SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY


class CodePersistenceError(Exception):
    pass


class CodePersistenceService:

    def __init__(self):
        if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
            raise CodePersistenceError(
                "Supabase backend credentials are not configured."
            )

        self.base_url = f"{SUPABASE_URL.rstrip('/')}/rest/v1"

        self.headers = {
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json",
        }

    def request(
        self,
        method: str,
        table: str,
        params: dict | None = None,
        payload: Any = None,
        prefer: str | None = None,
    ):
        headers = self.headers.copy()

        if prefer:
            headers["Prefer"] = prefer

        try:
            response = httpx.request(
                method=method,
                url=f"{self.base_url}/{table}",
                headers=headers,
                params=params,
                json=payload,
                timeout=60,
            )

            response.raise_for_status()

            if response.content:
                return response.json()

            return None

        except httpx.HTTPStatusError as error:
            raise CodePersistenceError(
                f"Supabase error: {error.response.text}"
            ) from error

        except httpx.RequestError as error:
            raise CodePersistenceError(
                f"Supabase connection failed: {str(error)}"
            ) from error

    @staticmethod
    def content_hash(content: str) -> str:
        return hashlib.sha256(
            content.encode("utf-8")
        ).hexdigest()

    # --------------------------------------------------
    # INDEXING JOBS
    # --------------------------------------------------

    def create_job(
        self,
        repository_id: str,
        branch: str,
        commit_sha: str | None,
        total_files: int,
    ):
        result = self.request(
            "POST",
            "code_index_jobs",
            payload={
                "repository_id": repository_id,
                "branch": branch,
                "commit_sha": commit_sha,
                "status": "running",
                "total_files": total_files,
                "processed_files": 0,
                "failed_files": 0,
                "skipped_files": 0,
            },
            prefer="return=representation",
        )

        return result[0]["id"]

    # --------------------------------------------------
    # REPOSITORY FILES
    # --------------------------------------------------

    def get_existing_file(
        self,
        repository_id: str,
        file_path: str,
    ):
        result = self.request(
            "GET",
            "repository_files",
            params={
                "repository_id": f"eq.{repository_id}",
                "file_path": f"eq.{file_path}",
                "select": "*",
                "limit": "1",
            },
        )

        return result[0] if result else None

    def save_file(
        self,
        repository_id: str,
        file_path: str,
        language: str,
        github_sha: str | None,
        content: str,
        commit_sha: str | None,
        status: str,
    ):
        content_hash = self.content_hash(content)

        existing = self.get_existing_file(
            repository_id,
            file_path,
        )

        if (
            existing
            and existing.get("content_hash") == content_hash
            and existing.get("indexing_status") == "indexed"
            and status == "indexed"
        ):
            return {
                "file_id": existing["id"],
                "changed": False,
                "content_hash": content_hash,
            }

        payload = {
            "repository_id": repository_id,
            "file_path": file_path,
            "language": language,
            "github_blob_sha": github_sha,
            "content_hash": content_hash,
            "size_bytes": len(content.encode("utf-8")),
            "last_indexed_commit_sha": commit_sha,
            "indexing_status": status,
            "error_message": None,
        }

        if existing:
            result = self.request(
                "PATCH",
                "repository_files",
                params={"id": f"eq.{existing['id']}"},
                payload=payload,
                prefer="return=representation",
            )
        else:
            result = self.request(
                "POST",
                "repository_files",
                payload=payload,
                prefer="return=representation",
            )

        return {
            "file_id": result[0]["id"],
            "changed": True,
            "content_hash": content_hash,
        }

    # --------------------------------------------------
    # CODE CHUNKS AND EMBEDDINGS
    # --------------------------------------------------

    def replace_chunks(
        self,
        file_id: str,
        repository_id: str,
        chunks: list[dict],
        embeddings: list[list[float]],
        embedding_model: str,
    ):
        if len(chunks) != len(embeddings):
            raise CodePersistenceError(
                "Chunk and embedding counts do not match."
            )

        if not chunks:
            self.request(
                "DELETE",
                "code_chunks",
                params={"file_id": f"eq.{file_id}"},
            )
            return 0

        payload = []

        for chunk, embedding in zip(chunks, embeddings):
            if len(embedding) != 384:
                raise CodePersistenceError(
                    f"Expected 384 embedding dimensions, received {len(embedding)}."
                )

            payload.append({
                "repository_id": repository_id,
                "file_id": file_id,
                "chunk_index": chunk["chunk_index"],
                "chunk_type": chunk["chunk_type"],
                "symbol_name": chunk.get("symbol_name"),
                "symbol_type": chunk.get("symbol_type"),
                "language": chunk["language"],
                "start_line": chunk["start_line"],
                "end_line": chunk["end_line"],
                "content": chunk["content"],
                "content_hash": chunk["content_hash"],
                "embedding": "[" + ",".join(
                    str(float(value)) for value in embedding
                ) + "]",
                "embedding_model": embedding_model,
                "embedding_status": "completed",
            })

        self.request(
            "DELETE",
            "code_chunks",
            params={"file_id": f"eq.{file_id}"},
        )

        self.request(
            "POST",
            "code_chunks",
            payload=payload,
            prefer="return=minimal",
        )

        return len(payload)

    # --------------------------------------------------
    # DEPENDENCY GRAPH
    # --------------------------------------------------

    def get_repository_files(self, repository_id: str):
        return self.request(
            "GET",
            "repository_files",
            params={
                "repository_id": f"eq.{repository_id}",
                "select": "id,file_path",
            },
        ) or []

    @staticmethod
    def resolve_import_path(
        source_file_path: str,
        import_path: str,
        file_map: dict,
    ):
        """
        Resolve a local import to a repository file path.
        Supports relative JS/TS imports and Python module paths.
        """

        source = PurePosixPath(source_file_path)

        candidates = []

        if import_path.startswith("."):
            base = source.parent / import_path
            candidates.append(str(base))

        elif "/" not in import_path and "." in import_path:
            candidates.append(
                import_path.replace(".", "/")
            )

        elif "/" in import_path:
            candidates.append(import_path)

        extensions = [
            "",
            ".py",
            ".js",
            ".jsx",
            ".ts",
            ".tsx",
            ".json",
        ]

        expanded_candidates = []

        for candidate in candidates:
            candidate = str(PurePosixPath(candidate))

            for extension in extensions:
                expanded_candidates.append(
                    candidate + extension
                )

            for extension in (
                ".js",
                ".jsx",
                ".ts",
                ".tsx",
            ):
                expanded_candidates.append(
                    str(PurePosixPath(candidate) / f"index{extension}")
                )

        for candidate in expanded_candidates:
            normalized = str(PurePosixPath(candidate))

            if normalized in file_map:
                return file_map[normalized]

        return None

    def replace_dependencies(
        self,
        repository_id: str,
        source_file_id: str,
        source_file_path: str,
        imports: list[dict],
    ):
        """
        Replace all dependencies for one source file.
        Resolve imports against indexed repository files.
        """

        self.request(
            "DELETE",
            "code_dependencies",
            params={
                "source_file_id": f"eq.{source_file_id}"
            },
        )

        if not imports:
            return {
                "total": 0,
                "resolved": 0,
                "external": 0,
                "unresolved": 0,
            }

        repository_files = self.get_repository_files(
            repository_id
        )

        file_map = {
            item["file_path"]: item["id"]
            for item in repository_files
        }

        payload = []

        for dependency in imports:
            import_path = dependency["import_path"]

            target_file_id = self.resolve_import_path(
                source_file_path,
                import_path,
                file_map,
            )

            if target_file_id:
                resolution_status = "resolved"

            elif import_path.startswith("."):
                resolution_status = "unresolved"

            else:
                resolution_status = "external"

            payload.append({
                "repository_id": repository_id,
                "source_file_id": source_file_id,
                "target_file_id": target_file_id,
                "import_path": import_path,
                "imported_symbols": dependency.get(
                    "imported_symbols",
                    [],
                ),
                "dependency_type": dependency.get(
                    "dependency_type",
                    "import",
                ),
                "source_line": dependency.get(
                    "source_line",
                    1,
                ),
                "resolution_status": resolution_status,
            })

        if payload:
            self.request(
                "POST",
                "code_dependencies",
                payload=payload,
                prefer="return=minimal",
            )

        return {
            "total": len(payload),
            "resolved": sum(
                item["resolution_status"] == "resolved"
                for item in payload
            ),
            "external": sum(
                item["resolution_status"] == "external"
                for item in payload
            ),
            "unresolved": sum(
                item["resolution_status"] == "unresolved"
                for item in payload
            ),
        }

    # --------------------------------------------------
    # SYMBOL RELATIONSHIP PERSISTENCE
    # --------------------------------------------------

    def replace_symbol_relationships(
        self,
        repository_id: str,
        file_id_map: dict,
        resolution_result: dict,
    ):
        """
        Replace symbol relationships for indexed repository files.

        file_id_map:
            Maps repository file paths to Supabase file UUIDs.

        resolution_result:
            Contains resolved_calls and unresolved_calls.
        """

        resolved_calls = resolution_result.get(
            "resolved_calls", []
        )

        unresolved_calls = resolution_result.get(
            "unresolved_calls", []
        )

        # Delete previous relationships for indexed source files.
        for source_file_id in set(file_id_map.values()):
            self.request(
                "DELETE",
                "code_symbol_relationships",
                params={
                    "source_file_id": f"eq.{source_file_id}"
                },
            )

        payload = []

        # --------------------------------------------------
        # RESOLVED FUNCTION CALLS
        # --------------------------------------------------

        for item in resolved_calls:
            source_path = item.get("source_file")
            target_path = item.get("target_file")

            source_file_id = file_id_map.get(source_path)
            target_file_id = file_id_map.get(target_path)

            if not source_file_id or not target_file_id:
                continue

            payload.append({
                "repository_id": repository_id,
                "source_file_id": source_file_id,
                "target_file_id": target_file_id,
                "caller_function": item.get("caller_function"),
                "called_symbol": item.get("called_symbol"),
                "target_symbol": item.get("target_symbol"),
                "source_line": item.get("source_line"),
                "target_start_line": item.get("target_start_line"),
                "resolution_status": "resolved",
                "resolution_method": item.get("resolution_method"),
            })

        # --------------------------------------------------
        # UNRESOLVED FUNCTION CALLS
        # --------------------------------------------------

        for item in unresolved_calls:
            source_path = item.get("source_file")

            source_file_id = file_id_map.get(source_path)

            if not source_file_id:
                continue

            payload.append({
                "repository_id": repository_id,
                "source_file_id": source_file_id,
                "target_file_id": None,
                "caller_function": item.get("caller_function"),
                "called_symbol": item.get("called_symbol"),
                "target_symbol": None,
                "source_line": item.get("source_line"),
                "target_start_line": None,
                "resolution_status": "unresolved",
                "resolution_method": None,
            })

        # --------------------------------------------------
        # SAVE RELATIONSHIPS
        # --------------------------------------------------

        if payload:
            self.request(
                "POST",
                "code_symbol_relationships",
                payload=payload,
                prefer="return=minimal",
            )

        return {
            "total": len(payload),
            "resolved": sum(
                item["resolution_status"] == "resolved"
                for item in payload
            ),
            "unresolved": sum(
                item["resolution_status"] == "unresolved"
                for item in payload
            ),
        }

    # --------------------------------------------------
    # UPDATE INDEXING JOB
    # --------------------------------------------------

    def update_job(
        self,
        job_id: str,
        updates: dict,
    ):
        self.request(
            "PATCH",
            "code_index_jobs",
            params={"id": f"eq.{job_id}"},
            payload=updates,
            prefer="return=minimal",
        )