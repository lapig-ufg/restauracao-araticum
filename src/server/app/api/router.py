from fastapi import APIRouter

from app.api.v1 import (
    database,
    health,
    map,
    queries_endpoints,
    system,
)

api_router = APIRouter()

api_router.include_router(health.router)

api_router.include_router(system.router)

api_router.include_router(map.router)

api_router.include_router(database.router)

api_router.include_router(queries_endpoints.router)
