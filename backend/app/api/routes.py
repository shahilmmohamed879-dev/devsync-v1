
import asyncio
import base64
import binascii
import httpx

from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.config import GEMINI_API_KEY, GEMINI_MODEL

router = APIRouter(prefix="/api", tags=["DevSync"])

GITHUB_API = "https://api.github.com"
GEMINI_API = "https://generativelanguage.googleapis.com/v1beta/models"

GITHUB_HEADERS_BASE = {
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
}

# ============================================================
# REPOSITORY FILE FILTERING
# ============================================================

IGNORED_DIRECTORIES = {
    "node_modules",
    ".git",
    ".next",
    ".nuxt",
    ".venv",
    "venv",
    "__pycache__",
    "dist",
    "build",
    "coverage",
    ".idea",
    ".vscode",
    "vendor",
    "target",
    "out",
    "bin",
    "obj",
    "Pods",
    ".terraform",
}

ALLOWED_EXTENSIONS = {
    ".py", ".pyi",
    ".js", ".jsx", ".mjs", ".cjs",
    ".ts", ".tsx",
    ".java",
    ".c", ".h", ".cpp", ".hpp", ".cc",
    ".cs",
    ".go",
    ".rs",
    ".php",
    ".rb",
    ".swift",
    ".kt", ".kts",
    ".dart",
    ".vue", ".svelte",
    ".html", ".css", ".scss",
    ".json",
    ".yaml", ".yml",
    ".toml",
    ".md", ".mdx",
    ".sql",
    ".sh",
    ".bat", ".ps1",
    ".dockerfile",
    ".xml",
    ".gradle",
    ".properties",
    ".env.example",
}

ALLOWED_FILENAMES = {
    "Dockerfile",
    "Makefile",
    "Procfile",
    "Jenkinsfile",
    "Justfile",
    "CMakeLists.txt",
    "requirements.txt",
    "Pipfile",
    "pyproject.toml",
    "package.json",
    "tsconfig.json",
    "vite.config.ts",
    "next.config.js",
    "next.config.ts",
    ".gitignore",
    ".dockerignore",
    ".env.example",
}

MAX_FILES = 50
MAX_FILE_SIZE = 100_000
MAX_TOTAL_SIZE = 1_000_000


def should_include_file(path: str, size: int) -> bool:
    if size <= 0 or size > MAX_FILE_SIZE:
        return False

    parts = path.split("/")

    if any(part in IGNORED_DIRECTORIES for part in parts):
        return False

    filename = parts[-1]

    if filename in ALLOWED_FILENAMES:
        return True

    if filename.startswith(".env") and filename != ".env.example":
        return False

    extension = "." + filename.rsplit(".", 1)[-1] if "." in filename else ""

    return extension.lower() in ALLOWED_EXTENSIONS


def github_headers(token: str) -> dict:
    return {
        **GITHUB_HEADERS_BASE,
        "Authorization": f"Bearer {token}",
    }


async def github_error(response: httpx.Response, fallback: str):
    if response.status_code == 401:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired GitHub token.",
        )

    if response.status_code == 403:
        raise HTTPException(
            status_code=403,
            detail="GitHub access denied. Check token permissions or API rate limits.",
        )

    if response.status_code == 404:
        raise HTTPException(
            status_code=404,
            detail="Repository or requested GitHub resource was not found.",
        )

    raise HTTPException(
        status_code=502,
        detail=fallback,
    )


# ============================================================
# GITHUB CONNECTION
# ============================================================

class GitHubConnectRequest(BaseModel):
    token: str = Field(min_length=20)


@router.post("/github/connect")
async def connect_github(request: GitHubConnectRequest):
    headers = github_headers(request.token)

    async with httpx.AsyncClient(timeout=20.0) as client:
        user_response = await client.get(
            f"{GITHUB_API}/user",
            headers=headers,
        )

        if user_response.status_code != 200:
            await github_error(
                user_response,
                "Unable to validate GitHub account.",
            )

        user = user_response.json()

        repos_response = await client.get(
            f"{GITHUB_API}/user/repos",
            headers=headers,
            params={
                "per_page": 100,
                "sort": "updated",
                "direction": "desc",
                "affiliation": "owner,collaborator,organization_member",
            },
        )

        if repos_response.status_code != 200:
            await github_error(
                repos_response,
                "Unable to fetch GitHub repositories.",
            )

        repositories = repos_response.json()

    return {
        "connected": True,
        "user": {
            "login": user["login"],
            "name": user.get("name"),
            "avatar_url": user.get("avatar_url"),
            "html_url": user["html_url"],
        },
        "repositories": [
            {
                "id": repo["id"],
                "name": repo["name"],
                "full_name": repo["full_name"],
                "description": repo.get("description"),
                "html_url": repo["html_url"],
                "private": repo["private"],
                "language": repo.get("language"),
                "default_branch": repo["default_branch"],
                "updated_at": repo["updated_at"],
            }
            for repo in repositories
        ],
    }


# ============================================================
# GITHUB REPOSITORY FILE FETCHER
# ============================================================

class RepositoryFilesRequest(BaseModel):
    token: str = Field(min_length=20)
    owner: str = Field(min_length=1, max_length=100)
    repo: str = Field(min_length=1, max_length=100)
    branch: str = Field(min_length=1, max_length=255)
    max_files: int = Field(default=30, ge=1, le=MAX_FILES)


async def fetch_blob(
    client: httpx.AsyncClient,
    headers: dict,
    blob_url: str,
):
    response = await client.get(blob_url, headers=headers)

    if response.status_code != 200:
        return None

    try:
        data = response.json()
        encoded_content = data.get("content", "")

        decoded = base64.b64decode(
            encoded_content.replace("\n", "")
        )

        content = decoded.decode("utf-8")

        return content

    except (
        ValueError,
        UnicodeDecodeError,
        binascii.Error,
        AttributeError,
    ):
        # Binary or unsupported file.
        return None


@router.post("/github/repository/files")
async def fetch_repository_files(request: RepositoryFilesRequest):
    headers = github_headers(request.token)

    owner = quote(request.owner, safe="")
    repo = quote(request.repo, safe="")
    branch = quote(request.branch, safe="")

    repository_url = f"{GITHUB_API}/repos/{owner}/{repo}"

    async with httpx.AsyncClient(timeout=45.0) as client:

        # STEP 1: Verify repository access.
        repository_response = await client.get(
            repository_url,
            headers=headers,
        )

        if repository_response.status_code != 200:
            await github_error(
                repository_response,
                "Unable to access the selected repository.",
            )

        repository_data = repository_response.json()

        # STEP 2: Retrieve recursive Git tree.
        tree_response = await client.get(
            f"{repository_url}/git/trees/{branch}",
            headers=headers,
            params={"recursive": "1"},
        )

        if tree_response.status_code != 200:
            await github_error(
                tree_response,
                "Unable to retrieve repository file tree.",
            )

        tree_data = tree_response.json()
        tree = tree_data.get("tree", [])

        # STEP 3: Select relevant source files.
        candidates = [
            item
            for item in tree
            if item.get("type") == "blob"
            and should_include_file(
                item.get("path", ""),
                item.get("size", 0),
            )
        ]

        selected_files = candidates[:request.max_files]

        # STEP 4: Fetch file contents with limited concurrency.
        semaphore = asyncio.Semaphore(5)

        async def process_file(item):
            async with semaphore:
                blob_url = (
                    f"{GITHUB_API}/repos/{owner}/{repo}"
                    f"/git/blobs/{item['sha']}"
                )

                content = await fetch_blob(
                    client,
                    headers,
                    blob_url,
                )

                if content is None:
                    return None

                return {
                    "path": item["path"],
                    "sha": item["sha"],
                    "size": item["size"],
                    "content": content,
                }

        results = await asyncio.gather(
            *[process_file(item) for item in selected_files]
        )

        # STEP 5: Enforce total response-size limit.
        files = []
        total_size = 0

        for result in results:
            if result is None:
                continue

            content_size = len(result["content"].encode("utf-8"))

            if total_size + content_size > MAX_TOTAL_SIZE:
                continue

            total_size += content_size
            files.append(result)

    return {
        "success": True,
        "repository": repository_data["full_name"],
        "branch": request.branch,
        "total_tree_entries": len(tree),
        "eligible_files": len(candidates),
        "fetched_files": len(files),
        "skipped_files": len(candidates) - len(files),
        "tree_truncated": tree_data.get("truncated", False),
        "total_content_bytes": total_size,
        "files": files,
    }


# ============================================================
# AI ASSISTANT
# ============================================================

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12000)


class ProjectContext(BaseModel):
    name: str
    slug: str | None = None
    description: str | None = None
    status: str | None = None
    languages: list[str] | None = None


class AIChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=30)
    active_project: ProjectContext | None = None


def build_system_prompt(project: ProjectContext | None) -> str:
    base_prompt = """
You are DevSync AI, an intelligent software engineering assistant.

Your responsibilities include:
- Software architecture and design.
- Debugging and explaining code.
- Understanding software requirements.
- API and database design.
- Code quality and maintainability.
- Testing and development workflows.
- Generative AI and RAG engineering.

Guidelines:
1. Give technically accurate answers.
2. Explain reasoning clearly.
3. Prefer practical implementation steps.
4. Never claim to have inspected code or files that were not provided.
5. Never claim to have executed code or tests.
6. Distinguish verified information from assumptions.
7. When providing replacement code, provide complete files when sufficient context is available.
8. Do not invent project architecture or implementation details.
"""

    if project is None:
        return base_prompt + "\nNo project is currently selected."

    return (
        base_prompt
        + "\n\nCURRENT PROJECT CONTEXT:\n"
        + str(project.model_dump(exclude_none=True))
        + "\n\nUse this project information when relevant. "
        "Do not assume access to the project's source code."
    )


def extract_gemini_error(response: httpx.Response) -> str:
    try:
        data = response.json()
        error = data.get("error", {})
        message = error.get("message")

        if message:
            return str(message)[:1000]

    except (ValueError, AttributeError):
        pass

    return "Google returned an error without a readable message."


@router.post("/ai/chat")
async def ai_chat(request: AIChatRequest):
    if not GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is missing from backend/.env.",
        )

    if request.messages[-1].role != "user":
        raise HTTPException(
            status_code=400,
            detail="The latest message must be from the user.",
        )

    contents = [
        {
            "role": "model" if message.role == "assistant" else "user",
            "parts": [{"text": message.content}],
        }
        for message in request.messages
    ]

    payload = {
        "system_instruction": {
            "parts": [
                {
                    "text": build_system_prompt(request.active_project)
                }
            ]
        },
        "contents": contents,
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 2048,
        },
    }

    endpoint = f"{GEMINI_API}/{GEMINI_MODEL}:generateContent"

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                endpoint,
                params={"key": GEMINI_API_KEY},
                json=payload,
                headers={"Content-Type": "application/json"},
            )

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Gemini request timed out.",
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to the Gemini API.",
        )

    if response.status_code != 200:
        google_message = extract_gemini_error(response)

        print(
            f"Gemini API error: HTTP {response.status_code} "
            f"| Model: {GEMINI_MODEL} "
            f"| Message: {google_message}"
        )

        raise HTTPException(
            status_code=502,
            detail={
                "provider": "Google Gemini",
                "google_status": response.status_code,
                "model": GEMINI_MODEL,
                "message": google_message,
            },
        )

    try:
        result = response.json()
        candidate = result["candidates"][0]
        parts = candidate["content"]["parts"]

        reply = "\n".join(
            part["text"]
            for part in parts
            if "text" in part
        ).strip()

        if not reply:
            raise ValueError("Empty Gemini response")

    except (KeyError, IndexError, TypeError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="Gemini returned an empty or unsupported response.",
        )

    return {
        "reply": reply,
        "model": GEMINI_MODEL,
    }
