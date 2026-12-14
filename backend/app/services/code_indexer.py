import hashlib
import re
from pathlib import Path

from tree_sitter_language_pack import get_parser


LANGUAGE_MAP = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "tsx",
}

MAX_CHUNK_LINES = 100
CHUNK_OVERLAP = 15


def detect_language(file_path: str) -> str:
    extension = Path(file_path).suffix.lower()
    return LANGUAGE_MAP.get(extension, "unknown")


def content_hash(content: str) -> str:
    return hashlib.sha256(
        content.encode("utf-8")
    ).hexdigest()


def extract_symbols(node, source_bytes, language):
    symbols = []

    symbol_types = {
        "function_definition": "function",
        "function_declaration": "function",
        "method_definition": "method",
        "class_definition": "class",
        "class_declaration": "class",
        "interface_declaration": "interface",
        "type_alias_declaration": "type",
        "enum_declaration": "enum",
    }

    if node.type in symbol_types:
        name = None

        for child in node.children:
            if child.type in (
                "identifier",
                "property_identifier",
                "type_identifier",
            ):
                name = source_bytes[
                    child.start_byte:child.end_byte
                ].decode("utf-8", errors="replace")
                break

        if name:
            content = source_bytes[
                node.start_byte:node.end_byte
            ].decode("utf-8", errors="replace")

            symbols.append({
                "symbol_name": name,
                "symbol_type": symbol_types[node.type],
                "start_line": node.start_point.row + 1,
                "end_line": node.end_point.row + 1,
                "content": content,
                "language": language,
            })

    for child in node.children:
        symbols.extend(
            extract_symbols(child, source_bytes, language)
        )

    return symbols


def _parse_import_node(node, source_bytes, language):
    raw = source_bytes[
        node.start_byte:node.end_byte
    ].decode("utf-8", errors="replace").strip()

    import_path = None
    imported_symbols = []

    if language == "python":

        if node.type == "import_statement":
            match = re.match(r"import\s+(.+)", raw, re.DOTALL)

            if match:
                for item in match.group(1).split(","):
                    module = item.strip().split(" as ")[0].strip()

                    if module:
                        imported_symbols.append(module)

                import_path = (
                    imported_symbols[0]
                    if imported_symbols
                    else None
                )

        elif node.type == "import_from_statement":
            match = re.match(
                r"from\s+(.+?)\s+import\s+(.+)",
                raw,
                re.DOTALL,
            )

            if match:
                import_path = match.group(1).strip()

                imported_symbols = [
                    item.strip().split(" as ")[0].strip()
                    for item in match.group(2).split(",")
                    if item.strip()
                ]

    else:
        if node.type != "import_statement":
            return None

        # Standard ES module imports.
        source_match = re.search(
            r"\bfrom\s*['\"]([^'\"]+)['\"]",
            raw,
        )

        # Side-effect imports: import './module'
        if not source_match:
            source_match = re.match(
                r"import\s*['\"]([^'\"]+)['\"]",
                raw,
            )

        if source_match:
            import_path = source_match.group(1)

            # Extract named imports: import { a, b } from ...
            named_match = re.search(
                r"\{([^}]+)\}",
                raw,
            )

            if named_match:
                imported_symbols.extend([
                    item.strip().split(" as ")[0].strip()
                    for item in named_match.group(1).split(",")
                    if item.strip()
                ])

            else:
                # Extract default or namespace import.
                before_from = raw.split("from")[0]

                default_match = re.match(
                    r"import\s+([A-Za-z_$][\w$]*)",
                    before_from,
                )

                if default_match:
                    imported_symbols.append(
                        default_match.group(1)
                    )

    if not import_path:
        return None

    return {
        "import_path": import_path,
        "imported_symbols": imported_symbols,
        "dependency_type": "import",
        "source_line": node.start_point.row + 1,
    }


def _walk_import_nodes(node, source_bytes, language):
    imports = []

    supported_nodes = (
        {"import_statement", "import_from_statement"}
        if language == "python"
        else {"import_statement"}
    )

    if node.type in supported_nodes:
        dependency = _parse_import_node(
            node,
            source_bytes,
            language,
        )

        if dependency:
            imports.append(dependency)

    for child in node.children:
        imports.extend(
            _walk_import_nodes(
                child,
                source_bytes,
                language,
            )
        )

    return imports


def extract_imports(file_path: str, content: str):
    language = detect_language(file_path)

    if language == "unknown":
        return []

    source_bytes = content.encode("utf-8")
    parser = get_parser(language)
    tree = parser.parse(source_bytes)

    return _walk_import_nodes(
        tree.root_node,
        source_bytes,
        language,
    )


def create_chunks(file_path, content, symbols, language):
    lines = content.splitlines()
    chunks = []

    if symbols:
        for symbol in symbols:
            chunks.append({
                "chunk_index": len(chunks),
                "chunk_type": "symbol",
                "symbol_name": symbol["symbol_name"],
                "symbol_type": symbol["symbol_type"],
                "language": language,
                "start_line": symbol["start_line"],
                "end_line": symbol["end_line"],
                "content": symbol["content"],
                "content_hash": content_hash(
                    symbol["content"]
                ),
            })

    else:
        start = 0

        while start < len(lines):
            end = min(
                start + MAX_CHUNK_LINES,
                len(lines),
            )

            chunk_content = "\n".join(
                lines[start:end]
            )

            if chunk_content.strip():
                chunks.append({
                    "chunk_index": len(chunks),
                    "chunk_type": "file",
                    "symbol_name": None,
                    "symbol_type": None,
                    "language": language,
                    "start_line": start + 1,
                    "end_line": end,
                    "content": chunk_content,
                    "content_hash": content_hash(
                        chunk_content
                    ),
                })

            if end >= len(lines):
                break

            start = end - CHUNK_OVERLAP

    return chunks


def index_file(file_path: str, content: str):
    language = detect_language(file_path)

    if language == "unknown":
        return []

    source_bytes = content.encode("utf-8")
    parser = get_parser(language)
    tree = parser.parse(source_bytes)

    symbols = extract_symbols(
        tree.root_node,
        source_bytes,
        language,
    )

    return create_chunks(
        file_path,
        content,
        symbols,
        language,
    )