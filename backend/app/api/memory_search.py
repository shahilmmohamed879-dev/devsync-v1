import httpx

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from uuid import UUID

from app.core.config import SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
from app.services.memory_embedding_service import (
    get_embedding_model,
    EMBEDDING_MODEL,
)


router = APIRouter(
    prefix="/api/memory",
    tags=["Semantic Memory Search"],
)


class MemorySearchRequest(BaseModel):
    project_id: UUID
    query: str = Field(min_length=2, max_length=2000)
    match_count: int = Field(default=5, ge=1, le=20)


@router.post("/search")
async def search_project_memories(request: MemorySearchRequest):

    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=500,
            detail="Supabase configuration is missing.",
        )

    try:
        model = get_embedding_model()

        vector = list(model.embed([request.query]))[0]
        embedding = [float(value) for value in vector]

        headers = {
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json",
        }

        payload = {
            "query_embedding": embedding,
            "match_count": request.match_count,
            "filter_project_id": str(request.project_id),
        }

        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{SUPABASE_URL.rstrip('/')}/rest/v1/rpc/match_project_memories",
                headers=headers,
                json=payload,
            )

            response.raise_for_status()
            memories = response.json()

        return {
            "success": True,
            "query": request.query,
            "project_id": str(request.project_id),
            "embedding_model": EMBEDDING_MODEL,
            "results_count": len(memories),
            "memories": memories,
        }

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=exc.response.status_code,
            detail=f"Supabase memory search failed: {exc.response.text}",
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Semantic memory search failed: {str(exc)}",
        ) from exc