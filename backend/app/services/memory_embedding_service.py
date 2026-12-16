import logging
from datetime import datetime, timezone
from typing import Optional

import httpx
from fastembed import TextEmbedding

from app.core.config import SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY


logger = logging.getLogger(__name__)

EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
EMBEDDING_DIMENSIONS = 384

_model = None


def get_embedding_model():
    """Load the embedding model once and reuse it."""
    global _model

    if _model is None:
        _model = TextEmbedding(model_name=EMBEDDING_MODEL)

    return _model


def create_memory_text(memory: dict) -> str:
    """Build meaningful text from a saved project memory."""
    return (
        f"Category: {memory.get('category', '')}\n"
        f"Title: {memory.get('title', '')}\n"
        f"Content: {memory.get('content', '')}"
    )


class MemoryEmbeddingService:

    def __init__(self):
        if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
            raise RuntimeError("Supabase backend configuration is missing.")

        self.base_url = SUPABASE_URL.rstrip("/")
        self.headers = {
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json",
        }

    async def embed_pending_memories(
        self,
        project_id: Optional[str] = None,
        batch_size: int = 50,
    ) -> dict:
        """Generate and persist embeddings for pending memories."""

        params = {
            "select": "id,project_id,category,title,content",
            "embedding_status": "eq.pending",
            "order": "created_at.asc",
            "limit": str(batch_size),
        }

        if project_id:
            params["project_id"] = f"eq.{project_id}"

        async with httpx.AsyncClient(timeout=120.0) as client:

            response = await client.get(
                f"{self.base_url}/rest/v1/memory_entries",
                headers=self.headers,
                params=params,
            )
            response.raise_for_status()

            memories = response.json()

            if not memories:
                return {
                    "success": True,
                    "total_memories": 0,
                    "embedded_memories": 0,
                    "failed_memories": 0,
                    "message": "No pending memories found.",
                }

            model = get_embedding_model()

            texts = [
                create_memory_text(memory)
                for memory in memories
            ]

            vectors = list(model.embed(texts))

            embedded = 0
            failed = 0

            for memory, vector in zip(memories, vectors):

                try:
                    embedding = [float(value) for value in vector]

                    if len(embedding) != EMBEDDING_DIMENSIONS:
                        raise ValueError(
                            f"Expected {EMBEDDING_DIMENSIONS} dimensions, "
                            f"received {len(embedding)}."
                        )

                    payload = {
                        "embedding": embedding,
                        "embedding_model": EMBEDDING_MODEL,
                        "embedding_status": "completed",
                        "embedded_at": datetime.now(
                            timezone.utc
                        ).isoformat(),
                    }

                    update_response = await client.patch(
                        f"{self.base_url}/rest/v1/memory_entries",
                        headers=self.headers,
                        params={"id": f"eq.{memory['id']}"},
                        json=payload,
                    )

                    update_response.raise_for_status()
                    embedded += 1

                except Exception:
                    failed += 1
                    logger.exception(
                        "Failed to embed memory %s",
                        memory.get("id"),
                    )

                    await client.patch(
                        f"{self.base_url}/rest/v1/memory_entries",
                        headers=self.headers,
                        params={"id": f"eq.{memory['id']}"},
                        json={"embedding_status": "failed"},
                    )

            return {
                "success": failed == 0,
                "total_memories": len(memories),
                "embedded_memories": embedded,
                "failed_memories": failed,
                "embedding_model": EMBEDDING_MODEL,
                "embedding_dimensions": EMBEDDING_DIMENSIONS,
            }