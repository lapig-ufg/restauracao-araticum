import httpx
from fastapi import Request

from app.core.config import settings
from app.database import DatabaseClient
from app.integrations.ows.client import OWSClient
from app.services.database_service import DatabaseService
from app.services.map_service import MapService


def get_http_client(request: Request) -> httpx.AsyncClient:
    return request.app.state.http_client


def get_ows_client(request: Request) -> OWSClient:
    return OWSClient(
        http_client=get_http_client(request),
        api_url=settings.ows_api_url,
        service_url=settings.ows_service_url,
        download_api_url=settings.download_api_url,
        tile_hosts=settings.ows_tile_hosts,
        wms_version=settings.ows_wms_version,
    )


def get_map_service(request: Request) -> MapService:
    return MapService(ows_client=get_ows_client(request))


def get_database_client(
    request: Request,
) -> DatabaseClient:
    return request.app.state.database


def get_database_service(
    request: Request,
) -> DatabaseService:
    return DatabaseService(
        database=get_database_client(request),
    )
