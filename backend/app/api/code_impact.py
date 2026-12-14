from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.dependency_graph import DependencyGraphService
from app.services.code_persistence import CodePersistenceError


router = APIRouter(
    prefix="/api/code",
    tags=["Change Impact Analysis"],
)


class CodeImpactRequest(BaseModel):
    repository_id: UUID
    file_path: str = Field(min_length=1, max_length=1000)
    max_depth: int = Field(default=10, ge=1, le=20)
    symbol_name: Optional[str] = Field(
        default=None,
        min_length=1,
        max_length=200,
    )


@router.post("/impact")
def analyze_code_impact(request: CodeImpactRequest):
    try:
        service = DependencyGraphService()

        result = service.analyze_impact(
            repository_id=str(request.repository_id),
            file_path=request.file_path,
            max_depth=request.max_depth,
            symbol_name=request.symbol_name,
        )

        return {
            "success": True,
            **result,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        )

    except CodePersistenceError as error:
        raise HTTPException(
            status_code=502,
            detail=f"Database operation failed: {error}",
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Impact analysis failed: {error}",
        )