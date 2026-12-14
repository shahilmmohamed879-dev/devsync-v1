from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.code_indexer import (
    index_file,
    detect_language,
    extract_imports,
)

from app.services.symbol_analyzer import analyze_symbols

from app.services.symbol_resolution import resolve_symbol_calls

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

    dependency_stats = {
        "total": 0,
        "resolved": 0,
        "external": 0,
        "unresolved": 0,
    }

    dependency_failures = []

    # Symbol analysis data
    symbol_candidates = []
    file_id_map = {}
    symbol_failures = []

    try:

        for file in request.files:

            try:

                chunks = index_file(
                    file.path,
                    file.content,
                )

                language = detect_language(file.path)

                imports = extract_imports(
                    file.path,
                    file.content,
                )

                # --------------------------------------
                # Save file and chunks
                # --------------------------------------

                if not chunks:

                    if persistence:

                        saved_file = persistence.save_file(
                            repository_id=str(request.repository_id),
                            file_path=file.path,
                            language=language,
                            github_sha=file.sha,
                            content=file.content,
                            commit_sha=request.commit_sha,
                            status="skipped",
                        )

                        file_id_map[file.path] = (
                            saved_file["file_id"]
                        )

                        dependency_result = (
                            persistence.replace_dependencies(
                                repository_id=str(request.repository_id),
                                source_file_id=saved_file["file_id"],
                                source_file_path=file.path,
                                imports=imports,
                            )
                        )

                        for key in dependency_stats:

                            dependency_stats[key] += (
                                dependency_result[key]
                            )

                    skipped_files.append(file.path)

                    processed_files += 1

                else:

                    if persistence:

                        embedding_service = get_embedding_service()

                        embeddings = (
                            embedding_service.generate_embeddings(
                                [
                                    chunk["content"]
                                    for chunk in chunks
                                ]
                            )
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

                        file_id_map[file.path] = (
                            saved_file["file_id"]
                        )

                        persisted = persistence.replace_chunks(
                            file_id=saved_file["file_id"],
                            repository_id=str(request.repository_id),
                            chunks=chunks,
                            embeddings=embeddings,
                            embedding_model=MODEL_NAME,
                        )

                        persisted_chunks += persisted
                        embedded_chunks += persisted

                        # File dependency graph

                        try:

                            dependency_result = (
                                persistence.replace_dependencies(
                                    repository_id=str(request.repository_id),
                                    source_file_id=saved_file["file_id"],
                                    source_file_path=file.path,
                                    imports=imports,
                                )
                            )

                            for key in dependency_stats:

                                dependency_stats[key] += (
                                    dependency_result[key]
                                )

                        except Exception as dependency_error:

                            dependency_failures.append({
                                "file_path": file.path,
                                "error": str(dependency_error),
                            })

                    results.extend(chunks)

                    indexed_files += 1
                    processed_files += 1

                # --------------------------------------
                # Symbol analysis
                # --------------------------------------

                try:

                    analysis = analyze_symbols(
                        file.path,
                        file.content,
                    )

                    symbol_candidates.append({
                        "file_path": file.path,
                        "analysis": analysis,
                        "imports": imports,
                    })

                except Exception as symbol_error:

                    symbol_failures.append({
                        "file_path": file.path,
                        "error": str(symbol_error),
                    })

            except Exception as error:

                failed_files.append({
                    "file_path": file.path,
                    "error": str(error),
                })

                processed_files += 1

        # ----------------------------------------------
        # Resolve cross-file symbol relationships
        # ----------------------------------------------

        symbol_result = {
            "total_calls": 0,
            "resolved_count": 0,
            "unresolved_count": 0,
            "resolved_calls": [],
            "unresolved_calls": [],
        }

        symbol_persistence_stats = {
            "total": 0,
            "resolved": 0,
            "unresolved": 0,
        }

        if symbol_candidates:

            symbol_result = resolve_symbol_calls(
                symbol_candidates
            )

            # Persist relationships only when repository
            # indexing and file persistence are enabled.

            if persistence and file_id_map:

                # Only persist symbol relationships from
                # files successfully saved in this batch.

                persistable_candidates = [
                    item
                    for item in symbol_candidates
                    if item["file_path"] in file_id_map
                ]

                persistable_paths = {
                    item["file_path"]
                    for item in persistable_candidates
                }

                # Keep relationships whose source and
                # target files are both in this batch.

                filtered_result = {
                    "resolved_calls": [
                        item
                        for item in symbol_result["resolved_calls"]
                        if (
                            item["source_file"] in persistable_paths
                            and item["target_file"] in persistable_paths
                        )
                    ],
                    "unresolved_calls": [
                        item
                        for item in symbol_result["unresolved_calls"]
                        if item["source_file"] in persistable_paths
                    ],
                }

                try:

                    symbol_persistence_stats = (
                        persistence.replace_symbol_relationships(
                            repository_id=str(request.repository_id),
                            file_id_map={
                                path: file_id
                                for path, file_id in file_id_map.items()
                                if path in persistable_paths
                            },
                            resolution_result=filtered_result,
                        )
                    )

                except Exception as symbol_error:

                    symbol_failures.append({
                        "file_path": "repository",
                        "error": str(symbol_error),
                    })

        # ----------------------------------------------
        # Update indexing job
        # ----------------------------------------------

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

        "dependency_graph": {
            **dependency_stats,
            "failed_files": dependency_failures,
        },

        "symbol_analysis": {
            "total_calls": symbol_result["total_calls"],
            "resolved_calls": symbol_result["resolved_count"],
            "unresolved_calls": symbol_result["unresolved_count"],
            "persisted_relationships": symbol_persistence_stats,
            "failed_files": symbol_failures,
        },

        "chunks": results,
    }