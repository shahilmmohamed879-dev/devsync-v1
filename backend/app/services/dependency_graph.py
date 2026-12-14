from collections import deque

from app.services.code_persistence import CodePersistenceService


class DependencyGraphService:

    def __init__(self):
        self.persistence = CodePersistenceService()

    def get_repository_files(self, repository_id: str):
        return self.persistence.request(
            "GET",
            "repository_files",
            params={
                "repository_id": f"eq.{repository_id}",
                "select": "id,file_path,language",
            },
        ) or []

    def get_repository_dependencies(self, repository_id: str):
        return self.persistence.request(
            "GET",
            "code_dependencies",
            params={
                "repository_id": f"eq.{repository_id}",
                "select": (
                    "source_file_id,target_file_id,import_path,"
                    "imported_symbols,source_line,resolution_status"
                ),
                "resolution_status": "eq.resolved",
            },
        ) or []

    def get_symbol_relationships(self, repository_id: str):
        return self.persistence.request(
            "GET",
            "code_symbol_relationships",
            params={
                "repository_id": f"eq.{repository_id}",
                "select": (
                    "source_file_id,target_file_id,caller_function,"
                    "called_symbol,target_symbol,source_line,"
                    "target_start_line,resolution_status,resolution_method"
                ),
                "resolution_status": "eq.resolved",
            },
        ) or []

    def find_file(self, repository_files: list, file_path: str):
        for file in repository_files:
            if file["file_path"] == file_path:
                return file

        return None

    def analyze_symbol_impact(
        self,
        repository_id: str,
        changed_file: dict,
        symbol_name: str,
        max_depth: int = 10,
    ):
        relationships = self.get_symbol_relationships(
            repository_id
        )

        file_map = {
            file["id"]: file
            for file in self.get_repository_files(repository_id)
        }

        changed_file_id = changed_file["id"]

        # Each node represents a function in a particular file.
        # If function A calls function B, changing B may affect A.

        reverse_graph = {}

        for relationship in relationships:

            target_file_id = relationship.get("target_file_id")
            source_file_id = relationship.get("source_file_id")
            target_symbol = relationship.get("target_symbol")
            caller_function = relationship.get("caller_function")

            if not all([
                target_file_id,
                source_file_id,
                target_symbol,
                caller_function,
            ]):
                continue

            target_node = (
                target_file_id,
                target_symbol,
            )

            reverse_graph.setdefault(
                target_node,
                [],
            ).append(relationship)

        starting_node = (
            changed_file_id,
            symbol_name,
        )

        queue = deque([
            (starting_node, 0)
        ])

        visited = {starting_node}
        affected_symbols = []

        while queue:

            current_node, depth = queue.popleft()

            if depth >= max_depth:
                continue

            callers = reverse_graph.get(
                current_node,
                [],
            )

            for relationship in callers:

                source_file_id = relationship["source_file_id"]
                caller_function = relationship["caller_function"]

                affected_node = (
                    source_file_id,
                    caller_function,
                )

                if affected_node in visited:
                    continue

                visited.add(affected_node)

                source_file = file_map.get(source_file_id)

                if not source_file:
                    continue

                next_depth = depth + 1

                affected_symbols.append({
                    "file_id": source_file_id,
                    "file_path": source_file["file_path"],
                    "language": source_file.get("language"),
                    "affected_function": caller_function,
                    "changed_or_called_symbol": relationship.get(
                        "called_symbol"
                    ),
                    "target_symbol": relationship.get(
                        "target_symbol"
                    ),
                    "source_line": relationship.get("source_line"),
                    "target_start_line": relationship.get(
                        "target_start_line"
                    ),
                    "impact_type": (
                        "direct" if next_depth == 1 else "indirect"
                    ),
                    "dependency_depth": next_depth,
                    "resolution_method": relationship.get(
                        "resolution_method"
                    ),
                })

                queue.append((
                    affected_node,
                    next_depth,
                ))

        direct = [
            item for item in affected_symbols
            if item["impact_type"] == "direct"
        ]

        indirect = [
            item for item in affected_symbols
            if item["impact_type"] == "indirect"
        ]

        return {
            "changed_symbol": {
                "name": symbol_name,
                "file_path": changed_file["file_path"],
                "file_id": changed_file_id,
            },
            "symbol_summary": {
                "total_affected_symbols": len(affected_symbols),
                "directly_affected": len(direct),
                "indirectly_affected": len(indirect),
                "maximum_depth": max(
                    (
                        item["dependency_depth"]
                        for item in affected_symbols
                    ),
                    default=0,
                ),
            },
            "directly_affected_symbols": direct,
            "indirectly_affected_symbols": indirect,
            "all_affected_symbols": affected_symbols,
        }

    def analyze_impact(
        self,
        repository_id: str,
        file_path: str,
        max_depth: int = 10,
        symbol_name: str = None,
    ):

        repository_files = self.get_repository_files(
            repository_id
        )

        changed_file = self.find_file(
            repository_files,
            file_path,
        )

        if not changed_file:
            raise ValueError(
                f"File '{file_path}' was not found in the indexed repository."
            )

        dependencies = self.get_repository_dependencies(
            repository_id
        )

        file_map = {
            file["id"]: file
            for file in repository_files
        }

        reverse_graph = {}

        for dependency in dependencies:

            target_id = dependency.get("target_file_id")
            source_id = dependency.get("source_file_id")

            if not target_id or not source_id:
                continue

            reverse_graph.setdefault(
                target_id,
                [],
            ).append(dependency)

        changed_file_id = changed_file["id"]

        visited = {changed_file_id}

        queue = deque([
            (changed_file_id, 0)
        ])

        affected_files = []

        while queue:

            current_file_id, depth = queue.popleft()

            if depth >= max_depth:
                continue

            dependents = reverse_graph.get(
                current_file_id,
                [],
            )

            for dependency in dependents:

                dependent_id = dependency["source_file_id"]

                if dependent_id in visited:
                    continue

                visited.add(dependent_id)

                dependent_file = file_map.get(dependent_id)

                if not dependent_file:
                    continue

                next_depth = depth + 1

                affected_files.append({
                    "file_id": dependent_id,
                    "file_path": dependent_file["file_path"],
                    "language": dependent_file.get("language"),
                    "impact_type": (
                        "direct" if next_depth == 1 else "indirect"
                    ),
                    "dependency_depth": next_depth,
                    "import_path": dependency["import_path"],
                    "imported_symbols": (
                        dependency.get("imported_symbols") or []
                    ),
                    "source_line": dependency["source_line"],
                    "depends_on": file_map.get(
                        current_file_id, {}
                    ).get("file_path"),
                })

                queue.append((
                    dependent_id,
                    next_depth,
                ))

        direct_impact = [
            item for item in affected_files
            if item["impact_type"] == "direct"
        ]

        indirect_impact = [
            item for item in affected_files
            if item["impact_type"] == "indirect"
        ]

        result = {
            "repository_id": repository_id,
            "changed_file": {
                "file_id": changed_file_id,
                "file_path": changed_file["file_path"],
                "language": changed_file.get("language"),
            },
            "summary": {
                "total_affected_files": len(affected_files),
                "directly_affected": len(direct_impact),
                "indirectly_affected": len(indirect_impact),
                "maximum_depth": max(
                    (
                        item["dependency_depth"]
                        for item in affected_files
                    ),
                    default=0,
                ),
            },
            "direct_impact": direct_impact,
            "indirect_impact": indirect_impact,
            "all_affected_files": affected_files,
        }

        if symbol_name:
            result["symbol_impact"] = self.analyze_symbol_impact(
                repository_id=repository_id,
                changed_file=changed_file,
                symbol_name=symbol_name,
                max_depth=max_depth,
            )

        return result