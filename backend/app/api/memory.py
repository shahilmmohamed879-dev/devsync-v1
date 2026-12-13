from uuid import UUID
from typing import Literal

import httpx

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.config import (
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
)


router = APIRouter(
    prefix="/api/memory",
    tags=["Project Memory"],
)


MemoryCategory = Literal[
    "overview",
    "architecture",
    "technology",
    "decision",
    "implementation",
    "issue",
    "requirement",
]


class MemoryCreate(BaseModel):
    project_id: UUID
    category: MemoryCategory
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1)


class MemoryUpdate(BaseModel):
    category: MemoryCategory | None = None
    title: str | None = Field(default=None, max_length=200)
    content: str | None = None


def get_headers():
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=500,
            detail="Supabase backend configuration is missing.",
        )

    return {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }


def handle_supabase_error(response):
    if response.is_error:
        raise HTTPException(
            status_code=502,
            detail="Supabase memory operation failed.",
        )


@router.get("/{project_id}")
def get_project_memories(project_id: UUID):

    url = f"{SUPABASE_URL}/rest/v1/memory_entries"

    params = {
        "select": "*",
        "project_id": f"eq.{project_id}",
        "order": "created_at.desc",
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.get(
                url,
                headers=get_headers(),
                params=params,
            )

        handle_supabase_error(response)

        return {
            "success": True,
            "project_id": str(project_id),
            "total": len(response.json()),
            "memories": response.json(),
        }

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to Supabase.",
        )


@router.post("")
def create_memory(request: MemoryCreate):

    url = f"{SUPABASE_URL}/rest/v1/memory_entries"

    payload = {
        "project_id": str(request.project_id),
        "category": request.category,
        "title": request.title,
        "content": request.content,
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.post(
                url,
                headers=get_headers(),
                json=payload,
            )

        handle_supabase_error(response)

        return {
            "success": True,
            "memory": response.json()[0],
        }

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to Supabase.",
        )


@router.patch("/{memory_id}")
def update_memory(
    memory_id: UUID,
    request: MemoryUpdate,
):

    payload = request.model_dump(exclude_unset=True)

    if not payload:
        raise HTTPException(
            status_code=400,
            detail="No update fields provided.",
        )

    url = f"{SUPABASE_URL}/rest/v1/memory_entries"

    params = {
        "id": f"eq.{memory_id}",
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.patch(
                url,
                headers=get_headers(),
                params=params,
                json=payload,
            )

        handle_supabase_error(response)

        records = response.json()

        if not records:
            raise HTTPException(
                status_code=404,
                detail="Memory entry not found.",
            )

        return {
            "success": True,
            "memory": records[0],
        }

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to Supabase.",
        )


@router.delete("/{memory_id}")
def delete_memory(memory_id: UUID):

    url = f"{SUPABASE_URL}/rest/v1/memory_entries"

    params = {
        "id": f"eq.{memory_id}",
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.delete(
                url,
                headers=get_headers(),
                params=params,
            )

        handle_supabase_error(response)

        if not response.json():
            raise HTTPException(
                status_code=404,
                detail="Memory entry not found.",
            )

        return {
            "success": True,
            "message": "Memory deleted successfully.",
        }

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to Supabase.",
        )