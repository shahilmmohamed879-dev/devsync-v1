from typing import Any

from app.services.dependency_graph import DependencyGraphService


class GraphContextService:
    """
    Builds graph-aware context from semantically retrieved code.

    Reuses the existing dependency and symbol relationship tables.
    Does not modify repository data.
    """

    def __init__(self):
        self.graph = DependencyGraphService()

    @staticmethod
    def _safe_int(value: Any, default: int = 0) -> int:
        try:
            return int(value)
        except (TypeError, ValueError):
            return default

    def build_context(
        self,
        repository_id: str,
        code_chunks: list[dict],
        max_depth: int = 3,
        max_seed_files: int = 5,
        max_related_files: int = 20,
    ) -> dict:

        if not repository_id:
            raise ValueError("Repository ID is required.")

        if not code_chunks:
            return {
                "seed_files": [],
                "related_files": [],
                "relationships": [],
                "summary": {
                    "seed_file_count": 0,
                    "related_file_count": 0,
                    "relationship_count": 0,
                },
            }

        # Identify unique files from semantic retrieval.
        seed_files = []
        seen_paths = set()

        for chunk in code_chunks:
            file_path = chunk.get("file_path")

            if not file_path or file_path in seen_paths:
                continue

            seen_paths.add(file_path)

            seed_files.append({
                "file_path": file_path,
                "symbol_name": chunk.get("symbol_name"),
                "language": chunk.get("language"),
            })

            if len(seed_files) >= max_seed_files:
                break

        related_files = {}
        relationships = []

        seen_relationships = set()

        for seed in seed_files:

            file_path = seed["file_path"]

            # Reuse existing file-level dependency analysis.
            try:
                impact = self.graph.analyze_impact(
                    repository_id=repository_id,
                    file_path=file_path,
                    max_depth=max_depth,
                )
            except ValueError:
                continue

            for item in impact.get("all_affected_files", []):

                related_path = item.get("file_path")

                if not related_path or related_path in seen_paths:
                    continue

                if related_path not in related_files:
                    related_files[related_path] = {
                        "file_path": related_path,
                        "language": item.get("language"),
                        "relationship_type": item.get("impact_type"),
                        "dependency_depth": item.get(
                            "dependency_depth"
                        ),
                        "depends_on": item.get("depends_on"),
                    }

            # Trace symbol relationships when the retrieved chunk
            # identifies a symbol.
            symbol_name = seed.get("symbol_name")

            if symbol_name:

                try:
                    symbol_impact = self.graph.analyze_impact(
                        repository_id=repository_id,
                        file_path=file_path,
                        max_depth=max_depth,
                        symbol_name=symbol_name,
                    )
                except ValueError:
                    symbol_impact = {}

                symbol_items = symbol_impact.get(
                    "all_affected_symbols",
                    [],
                )

                for item in symbol_items:

                    relationship_key = (
                        item.get("file_path"),
                        item.get("affected_function"),
                        item.get("target_symbol"),
                    )

                    if relationship_key in seen_relationships:
                        continue

                    seen_relationships.add(relationship_key)

                    relationships.append({
                        "file_path": item.get("file_path"),
                        "affected_function": item.get(
                            "affected_function"
                        ),
                        "target_symbol": item.get("target_symbol"),
                        "called_symbol": item.get(
                            "changed_or_called_symbol"
                        ),
                        "source_line": item.get("source_line"),
                        "impact_type": item.get("impact_type"),
                        "dependency_depth": item.get(
                            "dependency_depth"
                        ),
                    })

        ordered_related_files = sorted(
            related_files.values(),
            key=lambda item: (
                self._safe_int(item.get("dependency_depth")),
                item.get("file_path", ""),
            ),
        )[:max_related_files]

        return {
            "seed_files": seed_files,
            "related_files": ordered_related_files,
            "relationships": relationships,
            "summary": {
                "seed_file_count": len(seed_files),
                "related_file_count": len(ordered_related_files),
                "relationship_count": len(relationships),
            },
        }

    @staticmethod
    def format_context(graph_context: dict) -> str:

        if not graph_context:
            return "No dependency graph context was available."

        parts = [
            "REPOSITORY DEPENDENCY GRAPH CONTEXT",
            "",
            "SEMANTICALLY RETRIEVED FILES:",
        ]

        for item in graph_context.get("seed_files", []):
            parts.append(
                f"- {item['file_path']} "
                f"(symbol: {item.get('symbol_name') or 'not specified'})"
            )

        parts.extend([
            "",
            "RELATED FILES:",
        ])

        related_files = graph_context.get("related_files", [])

        if not related_files:
            parts.append(
                "No resolved related-file dependencies were found."
            )

        for item in related_files:
            parts.append(
                f"- {item['file_path']} | "
                f"relationship: {item.get('relationship_type')} | "
                f"depth: {item.get('dependency_depth')} | "
                f"depends on: {item.get('depends_on')}"
            )

        parts.extend([
            "",
            "RESOLVED SYMBOL RELATIONSHIPS:",
        ])

        relationships = graph_context.get("relationships", [])

        if not relationships:
            parts.append(
                "No resolved symbol relationships were found."
            )

        for item in relationships:
            parts.append(
                f"- {item.get('file_path')}: "
                f"{item.get('affected_function')} -> "
                f"{item.get('target_symbol')} | "
                f"impact: {item.get('impact_type')} | "
                f"depth: {item.get('dependency_depth')}"
            )

        summary = graph_context.get("summary", {})

        parts.extend([
            "",
            "GRAPH SUMMARY:",
            f"- Seed files: {summary.get('seed_file_count', 0)}",
            f"- Related files: {summary.get('related_file_count', 0)}",
            f"- Symbol relationships: "
            f"{summary.get('relationship_count', 0)}",
        ])

        return "\n".join(parts)