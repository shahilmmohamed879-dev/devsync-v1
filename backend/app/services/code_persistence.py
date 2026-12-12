import hashlib
import os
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

        # Existing chunks are replaced after the new payload is prepared.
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