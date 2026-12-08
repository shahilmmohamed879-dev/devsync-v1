import hashlib
from pathlib import Path
from typing import Any

from tree_sitter_language_pack import get_parser


LANGUAGE_MAP = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "tsx",
}

SYMBOL_TYPES = {
    "function_definition": "function",
    "class_definition": "class",
    "function_declaration": "function",
    "generator_function_declaration": "function",
    "class_declaration": "class",
    "method_definition": "method",
    "interface_declaration": "interface",
    "type_alias_declaration": "type",
    "enum_declaration": "enum",
}

MAX_CHUNK_LINES = 100
CHUNK_OVERLAP = 15


def detect_language(file_path: str) -> str:
    extension = Path(file_path).suffix.lower()
    return LANGUAGE_MAP.get(extension, "unknown")


def calculate_hash(content: str) -> str:
    return hashlib.sha256(
        content.encode("utf-8")
    ).hexdigest()


def split_large_symbol(
    content: str,
    start_line: int,
    max_lines: int = MAX_CHUNK_LINES,
) -> list[dict[str, Any]]:

    lines = content.splitlines()
    chunks = []

    position = 0

    while position < len(lines):
        end = min(position + max_lines, len(lines))

        chunk_content = "\n".join(lines[position:end])

        chunks.append({
            "content": chunk_content,
            "start_line": start_line + position,
            "end_line": start_line + end - 1,
        })

        if end >= len(lines):
            break

        position = end - CHUNK_OVERLAP

    return chunks


def fallback_chunk(
    content: str,
    max_lines: int = MAX_CHUNK_LINES,
) -> list[dict[str, Any]]:

    return split_large_symbol(content, 1, max_lines)


def extract_symbols(
    source: bytes,
    parser: Any,
) -> list[dict[str, Any]]:

    tree = parser.parse(source)
    root = tree.root_node

    symbols = []

    def traverse(node: Any) -> None:
        node_type = node.type

        if node_type in SYMBOL_TYPES:
            name_node = node.child_by_field_name("name")

            if name_node is not None:
                symbol_name = source[
                    name_node.start_byte:name_node.end_byte
                ].decode("utf-8", errors="replace")

                symbol_content = source[
                    node.start_byte:node.end_byte
                ].decode("utf-8", errors="replace")

                symbols.append({
                    "symbol_name": symbol_name,
                    "symbol_type": SYMBOL_TYPES[node_type],
                    "start_line": node.start_point.row + 1,
                    "content": symbol_content,
                })

        for child in node.children:
            traverse(child)

    traverse(root)

    return symbols


def index_file(
    file_path: str,
    content: str,
) -> list[dict[str, Any]]:

    language = detect_language(file_path)

    if language == "unknown":
        return []

    source = content.encode("utf-8")

    try:
        parser = get_parser(language)
        symbols = extract_symbols(source, parser)
    except Exception:
        symbols = []

    chunks = []

    if symbols:
        for symbol in symbols:
            symbol_chunks = split_large_symbol(
                symbol["content"],
                symbol["start_line"],
            )

            for part in symbol_chunks:
                chunks.append({
                    "file_path": file_path,
                    "language": language,
                    "chunk_type": "symbol",
                    "symbol_name": symbol["symbol_name"],
                    "symbol_type": symbol["symbol_type"],
                    "start_line": part["start_line"],
                    "end_line": part["end_line"],
                    "content": part["content"],
                    "content_hash": calculate_hash(part["content"]),
                })

    else:
        for part in fallback_chunk(content):
            chunks.append({
                "file_path": file_path,
                "language": language,
                "chunk_type": "code",
                "symbol_name": None,
                "symbol_type": None,
                "start_line": part["start_line"],
                "end_line": part["end_line"],
                "content": part["content"],
                "content_hash": calculate_hash(part["content"]),
            })

    for index, chunk in enumerate(chunks):
        chunk["chunk_index"] = index

    return chunks