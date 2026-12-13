from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.config import (
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
)

from app.services.embedding_service import (
    get_embedding_service,
    MODEL_NAME,
)


router = APIRouter(
    prefix="/api/code",
    tags=["Semantic Code Search"],
)


class CodeSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=2000)

    repository_id: UUID | None = None

    match_count: int = Field(
        default=5,
        ge=1,
        le=20,
    )


@router.post("/search")
def semantic_code_search(request: CodeSearchRequest):

    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=500,
            detail="Supabase credentials are not configured.",
        )

    try:
        # 1. Convert the user's question into an embedding.
        embedding_service = get_embedding_service()

        embeddings = embedding_service.generate_embeddings(
            [request.query]
        )

        query_embedding = embeddings[0]

        # 2. Prepare Supabase RPC request.
        payload = {
            "query_embedding": "[" + ",".join(
                str(float(value))
                for value in query_embedding
            ) + "]",
            "match_count": request.match_count,
            "filter_repository_id": (
                str(request.repository_id)
                if request.repository_id else None
            ),
        }

        headers = {
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": (
                f"Bearer {SUPABASE_SERVICE_ROLE_KEY}"
            ),
            "Content-Type": "application/json",
        }

        # 3. Search similar code chunks using pgvector.
        response = httpx.post(
            f"{SUPABASE_URL.rstrip('/')}/rest/v1/rpc/match_code_chunks",
            headers=headers,
            json=payload,
            timeout=60,
        )

        response.raise_for_status()

        results = response.json()

        return {
            "success": True,
            "query": request.query,
            "embedding_model": MODEL_NAME,
            "embedding_dimensions": len(query_embedding),
            "total_results": len(results),
            "results": results,
        }

    except httpx.HTTPStatusError as error:
        raise HTTPException(
            status_code=502,
            detail=f"Supabase search failed: {error.response.text}",
        ) from error

    except httpx.RequestError as error:
        raise HTTPException(
            status_code=502,
            detail=f"Supabase connection failed: {str(error)}",
        ) from error

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        ) from error