from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.code_indexer import (
    index_file,
    detect_language,
)

from app.services.embedding_service import (
    get_embedding_service,
    MODEL_NAME,
)

from app.services.code_persistence import (
    CodePersistenceService,
    CodePersistenceError,
)


router = APIRouter(
    prefix="/api/code",
    tags=["Code Indexing"],
)


class CodeFile(BaseModel):
    path: str = Field(min_length=1, max_length=1000)
    content: str
    sha: str | None = None
    size: int = 0


class CodeIndexRequest(BaseModel):
    files: list[CodeFile] = Field(
        min_length=1,
        max_length=50,
    )

    repository_id: UUID | None = None
    branch: str = "main"
    commit_sha: str | None = None


@router.post("/index")
def index_repository(request: CodeIndexRequest):

    total_size = sum(
        len(file.content.encode("utf-8"))
        for file in request.files
    )

    if total_size > 1_000_000:
        raise HTTPException(
            status_code=413,
            detail="Repository content exceeds the 1 MB indexing limit.",
        )

    persistence = None
    job_id = None

    if request.repository_id:
        try:
            persistence = CodePersistenceService()

            job_id = persistence.create_job(
                repository_id=str(request.repository_id),
                branch=request.branch,
                commit_sha=request.commit_sha,
                total_files=len(request.files),
            )

        except CodePersistenceError as error:
            raise HTTPException(
                status_code=502,
                detail=str(error),
            )

    results = []
    skipped_files = []
    failed_files = []

    processed_files = 0
    indexed_files = 0
    persisted_chunks = 0
    embedded_chunks = 0

    try:
        for file in request.files:

            try:
                chunks = index_file(
                    file.path,
                    file.content,
                )

                language = detect_language(file.path)

                if not chunks:

                    if persistence:
                        persistence.save_file(
                            repository_id=str(request.repository_id),
                            file_path=file.path,
                            language=language,
                            github_sha=file.sha,
                            content=file.content,
                            commit_sha=request.commit_sha,
                            status="skipped",
                        )

                    skipped_files.append(file.path)
                    processed_files += 1
                    continue

                if persistence:

                    embedding_service = get_embedding_service()

                    embeddings = embedding_service.generate_embeddings(
                        [chunk["content"] for chunk in chunks]
                    )

                    saved_file = persistence.save_file(
                        repository_id=str(request.repository_id),
                        file_path=file.path,
                        language=language,
                        github_sha=file.sha,
                        content=file.content,
                        commit_sha=request.commit_sha,
                        status="indexed",
                    )

                    # Always synchronize chunks and embeddings.
                    # This also repairs previously saved chunks
                    # that have missing embeddings.

                    persisted = persistence.replace_chunks(
                        file_id=saved_file["file_id"],
                        repository_id=str(request.repository_id),
                        chunks=chunks,
                        embeddings=embeddings,
                        embedding_model=MODEL_NAME,
                    )

                    persisted_chunks += persisted
                    embedded_chunks += persisted

                results.extend(chunks)

                indexed_files += 1
                processed_files += 1

            except Exception as error:

                failed_files.append({
                    "file_path": file.path,
                    "error": str(error),
                })

                processed_files += 1

        if persistence and job_id:

            final_status = (
                "failed"
                if failed_files and not indexed_files
                else "completed"
            )

            persistence.update_job(
                job_id,
                {
                    "status": final_status,
                    "processed_files": processed_files,
                    "failed_files": len(failed_files),
                    "skipped_files": len(skipped_files),
                    "completed_at": datetime.now(
                        timezone.utc
                    ).isoformat(),
                },
            )

    except Exception as error:

        if persistence and job_id:

            try:
                persistence.update_job(
                    job_id,
                    {
                        "status": "failed",
                        "processed_files": processed_files,
                        "failed_files": len(failed_files) + 1,
                        "error_message": str(error),
                        "completed_at": datetime.now(
                            timezone.utc
                        ).isoformat(),
                    },
                )

            except Exception:
                pass

        raise HTTPException(
            status_code=500,
            detail=str(error),
        )

    return {
        "success": len(failed_files) == 0,
        "repository_id": (
            str(request.repository_id)
            if request.repository_id else None
        ),
        "job_id": job_id,
        "total_files": len(request.files),
        "indexed_files": indexed_files,
        "skipped_files": skipped_files,
        "failed_files": failed_files,
        "total_chunks": len(results),
        "persisted_chunks": persisted_chunks,
        "embedded_chunks": embedded_chunks,
        "embedding_model": MODEL_NAME if persistence else None,
        "chunks": results,
    }