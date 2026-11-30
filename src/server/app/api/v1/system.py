from typing import Any

from fastapi import APIRouter

from app.core.config import settings

router = APIRouter(
    prefix="/system",
    tags=["System"],
)


@router.get("/info")
async def system_info() -> dict[str, Any]:
    return {
        "application": {
            "name": settings.app_name,
            "version": settings.app_version,
            "environment": settings.app_env,
            "debug": settings.app_debug,
        },
        "services": {
            "ows_configured": bool(settings.ows_url),
            "database_configured": bool(settings.database_url),
        },
    }
