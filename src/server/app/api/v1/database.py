from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.dependencies import get_database_service
from app.schemas.database import DatabaseStatusResponse
from app.services.database_service import DatabaseService

router = APIRouter(
    prefix="/database",
    tags=["Database"],
)


@router.get(
    "/status",
    response_model=DatabaseStatusResponse,
)
async def get_database_status(
    service: Annotated[
        DatabaseService,
        Depends(get_database_service),
    ],
) -> DatabaseStatusResponse:
    return await service.get_status()
