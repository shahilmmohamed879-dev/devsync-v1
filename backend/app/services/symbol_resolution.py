from pathlib import PurePosixPath


def normalize_module_path(file_path: str) -> str:
    """
    Convert a repository file path into a Python-style module path.
    Example: src/utils.py -> src.utils
    """

    path = PurePosixPath(file_path)

    module = str(path.with_suffix("")).replace("/", ".")

    if module.endswith(".__init__"):
        module = module[:-9]

    return module


def get_imported_name(imported_symbol: str) -> str:
    """
    Extract the actual imported name, excluding aliases.
    Example: calculate as calc -> calculate
    """

    return imported_symbol.strip().split(" as ")[0].strip()


def resolve_symbol_calls(analyzed_files: list) -> dict:
    """
    Resolve function calls across analyzed repository files.

    Expected input:
    [
        {
            "file_path": "utils.py",
            "analysis": {
                "definitions": [...],
                "calls": [...]
            },
            "imports": [...]
        }
    ]

    Returns resolved and unresolved function calls.
    """

    definitions_by_file = {}
    files_by_path = {}
    module_map = {}

    # --------------------------------------------------
    # STEP 1: Collect file definitions and module paths.
    # --------------------------------------------------

    for file_data in analyzed_files:

        file_path = file_data["file_path"]

        analysis = file_data.get("analysis", {})

        definitions = analysis.get("definitions", [])

        files_by_path[file_path] = file_data

        module_name = normalize_module_path(file_path)

        module_map[module_name] = file_path

        definitions_by_file[file_path] = {
            definition["name"]: definition
            for definition in definitions
            if definition.get("name")
        }

    resolved_calls = []
    unresolved_calls = []

    # --------------------------------------------------
    # STEP 2: Analyze imports and function calls.
    # --------------------------------------------------

    for file_path, file_data in files_by_path.items():

        analysis = file_data.get("analysis", {})

        imports = file_data.get("imports", [])

        imported_symbols = {}

        # Build imported symbol map.

        for imported in imports:

            import_path = imported.get("import_path", "")

            symbols = imported.get("imported_symbols", [])

            target_file = module_map.get(import_path)

            # Handle imports without an explicit .py suffix.
            if not target_file:

                normalized_import = import_path.replace("/", ".")

                target_file = module_map.get(normalized_import)

            if not target_file:
                continue

            for symbol in symbols:

                actual_name = get_imported_name(symbol)

                imported_symbols[actual_name] = {
                    "target_file": target_file,
                    "import_path": import_path,
                }

        # --------------------------------------------------
        # STEP 3: Resolve each function call.
        # --------------------------------------------------

        for call in analysis.get("calls", []):

            called_symbol = call.get("called_symbol")

            if not called_symbol:
                continue

            # Handle calls such as module.calculate().
            simple_name = called_symbol.split(".")[-1]

            target = imported_symbols.get(simple_name)

            if target:

                target_file = target["target_file"]

                target_definition = definitions_by_file.get(
                    target_file,
                    {},
                ).get(simple_name)

                if target_definition:

                    resolved_calls.append({
                        "source_file": file_path,
                        "target_file": target_file,
                        "caller_function": call.get("caller_function"),
                        "called_symbol": simple_name,
                        "target_symbol": simple_name,
                        "target_symbol_type": target_definition.get(
                            "symbol_type"
                        ),
                        "source_line": call.get("start_line"),
                        "target_start_line": target_definition.get(
                            "start_line"
                        ),
                        "resolution_status": "resolved",
                        "resolution_method": "import",
                    })

                    continue

            # Check local function calls within the same file.

            local_definition = definitions_by_file.get(
                file_path,
                {},
            ).get(simple_name)

            if local_definition:

                resolved_calls.append({
                    "source_file": file_path,
                    "target_file": file_path,
                    "caller_function": call.get("caller_function"),
                    "called_symbol": simple_name,
                    "target_symbol": simple_name,
                    "target_symbol_type": local_definition.get(
                        "symbol_type"
                    ),
                    "source_line": call.get("start_line"),
                    "target_start_line": local_definition.get(
                        "start_line"
                    ),
                    "resolution_status": "resolved",
                    "resolution_method": "local",
                })

                continue

            # Could not safely identify the target.

            unresolved_calls.append({
                "source_file": file_path,
                "caller_function": call.get("caller_function"),
                "called_symbol": called_symbol,
                "source_line": call.get("start_line"),
                "resolution_status": "unresolved",
            })

    return {
        "total_calls": len(resolved_calls) + len(unresolved_calls),
        "resolved_count": len(resolved_calls),
        "unresolved_count": len(unresolved_calls),
        "resolved_calls": resolved_calls,
        "unresolved_calls": unresolved_calls,
    }