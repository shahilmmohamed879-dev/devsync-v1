from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.code_indexer import index_file


router = APIRouter(prefix="/api/code", tags=["Code Indexing"])


class CodeFile(BaseModel):
    path: str = Field(min_length=1, max_length=1000)
    content: str
    sha: str | None = None
    size: int = 0


class CodeIndexRequest(BaseModel):
    files: list[CodeFile] = Field(min_length=1, max_length=50)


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

    results = []
    skipped_files = []

    for file in request.files:

        try:
            chunks = index_file(
                file.path,
                file.content,
            )

            if not chunks:
                skipped_files.append(file.path)
                continue

            results.extend(chunks)

        except Exception as error:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to index {file.path}: {str(error)}",
            )

    return {
        "success": True,
        "total_files": len(request.files),
        "indexed_files": len(request.files) - len(skipped_files),
        "skipped_files": skipped_files,
        "total_chunks": len(results),
        "chunks": results,
    }