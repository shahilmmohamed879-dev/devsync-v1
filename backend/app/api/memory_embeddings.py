from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.memory_embedding_service import MemoryEmbeddingService


router = APIRouter(
    prefix="/api/memory",
    tags=["Memory Embeddings"],
)


class MemoryEmbeddingRequest(BaseModel):
    project_id: Optional[UUID] = None
    batch_size: int = Field(default=50, ge=1, le=100)


@router.post("/embed")
async def generate_memory_embeddings(
    request: MemoryEmbeddingRequest,
):
    try:
        service = MemoryEmbeddingService()

        result = await service.embed_pending_memories(
            project_id=str(request.project_id) if request.project_id else None,
            batch_size=request.batch_size,
        )

        return result

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Memory embedding failed: {str(exc)}",
        ) from exc