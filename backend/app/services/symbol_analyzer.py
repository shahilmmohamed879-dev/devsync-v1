from pathlib import Path

from tree_sitter_language_pack import get_parser

from app.services.code_indexer import detect_language


FUNCTION_TYPES = {
    "python": {
        "function_definition",
    },
    "javascript": {
        "function_declaration",
        "function_expression",
        "arrow_function",
        "method_definition",
    },
    "typescript": {
        "function_declaration",
        "function_expression",
        "arrow_function",
        "method_definition",
    },
    "tsx": {
        "function_declaration",
        "function_expression",
        "arrow_function",
        "method_definition",
    },
}

CLASS_TYPES = {
    "class_definition",
    "class_declaration",
}

CALL_TYPES = {
    "call",
    "call_expression",
}


def get_node_text(node, source_bytes):
    return source_bytes[
        node.start_byte:node.end_byte
    ].decode("utf-8", errors="replace")


def get_function_name(node, source_bytes):
    for child in node.children:

        if child.type in (
            "identifier",
            "property_identifier",
            "name",
        ):
            return get_node_text(child, source_bytes)

        if child.type == "variable_declarator":

            for nested in child.children:

                if nested.type in (
                    "identifier",
                    "property_identifier",
                ):
                    return get_node_text(
                        nested,
                        source_bytes,
                    )

    # Python anonymous or nested expressions may not have a name.
    return None


def get_call_name(node, source_bytes):
    function_node = node.child_by_field_name("function")

    if function_node is None:
        function_node = node.child_by_field_name("name")

    if function_node is None and node.children:
        function_node = node.children[0]

    if function_node is None:
        return None

    return get_node_text(
        function_node,
        source_bytes,
    )


def analyze_symbols(file_path: str, content: str):

    language = detect_language(file_path)

    if language == "unknown":
        return {
            "file_path": file_path,
            "language": language,
            "definitions": [],
            "calls": [],
        }

    source_bytes = content.encode("utf-8")

    parser = get_parser(language)

    tree = parser.parse(source_bytes)

    definitions = []
    calls = []

    function_types = FUNCTION_TYPES.get(
        language,
        set(),
    )

    def walk(node, current_function=None):

        node_type = node.type

        updated_function = current_function

        # Function definitions.

        if node_type in function_types:

            function_name = get_function_name(
                node,
                source_bytes,
            )

            if function_name:

                definition = {
                    "name": function_name,
                    "symbol_type": "function",
                    "start_line": node.start_point.row + 1,
                    "end_line": node.end_point.row + 1,
                    "parent_function": current_function,
                }

                definitions.append(definition)

                updated_function = function_name

        # Class definitions.

        elif node_type in CLASS_TYPES:

            class_name = get_function_name(
                node,
                source_bytes,
            )

            if class_name:

                definitions.append({
                    "name": class_name,
                    "symbol_type": "class",
                    "start_line": node.start_point.row + 1,
                    "end_line": node.end_point.row + 1,
                    "parent_function": current_function,
                })

        # Function calls.

        if node_type in CALL_TYPES:

            call_name = get_call_name(
                node,
                source_bytes,
            )

            if call_name:

                calls.append({
                    "called_symbol": call_name,
                    "caller_function": current_function,
                    "start_line": node.start_point.row + 1,
                    "end_line": node.end_point.row + 1,
                })

        # Continue recursively.

        for child in node.children:

            walk(
                child,
                updated_function,
            )

    walk(tree.root_node)

    return {
        "file_path": file_path,
        "language": language,
        "definitions": definitions,
        "calls": calls,
    }