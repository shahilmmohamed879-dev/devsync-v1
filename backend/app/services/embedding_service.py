from functools import lru_cache
from typing import Sequence

from fastembed import TextEmbedding


MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
EMBEDDING_DIMENSIONS = 384


class EmbeddingService:
    """Generate vector embeddings for DevSync code chunks."""

    def __init__(self):
        self.model = TextEmbedding(model_name=MODEL_NAME)

    def generate_embeddings(
        self,
        texts: Sequence[str],
    ) -> list[list[float]]:
        """Generate embeddings for multiple text inputs."""

        if not texts:
            return []

        cleaned_texts = [
            text.strip() if text and text.strip() else " "
            for text in texts
        ]

        embeddings = self.model.embed(cleaned_texts)

        results = [
            embedding.tolist()
            for embedding in embeddings
        ]

        for embedding in results:
            if len(embedding) != EMBEDDING_DIMENSIONS:
                raise ValueError(
                    f"Expected {EMBEDDING_DIMENSIONS} dimensions, "
                    f"received {len(embedding)}"
                )

        return results


@lru_cache(maxsize=1)
def get_embedding_service() -> EmbeddingService:
    """Return a shared embedding service instance."""
    return EmbeddingService()