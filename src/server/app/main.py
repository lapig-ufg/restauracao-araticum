from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings
from app.core.exceptions import ApplicationError
from app.core.logging import configure_logging, get_logger
from app.database import DatabaseClient

from pathlib import Path

from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

configure_logging()

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(
        "Iniciando %s versão %s no ambiente %s.",
        settings.app_name,
        settings.app_version,
        settings.app_env,
    )

    timeout = httpx.Timeout(
        connect=settings.ows_connect_timeout_seconds,
        read=settings.ows_read_timeout_seconds,
        write=settings.ows_write_timeout_seconds,
        pool=settings.ows_pool_timeout_seconds,
    )

    app.state.http_client = httpx.AsyncClient(
        timeout=httpx.Timeout(
            connect=15.0,
            read=300.0,
            write=60.0,
            pool=15.0,
        ),
        verify=settings.ows_verify_ssl,
        follow_redirects=False,
    )
    database = DatabaseClient(
        lapig_dsn=settings.lapig_database_url,
        general_dsn=settings.general_database_url,
        min_pool_size=settings.pg_min_pool_size,
        max_pool_size=settings.pg_max_pool_size,
        command_timeout=(settings.pg_command_timeout_seconds),
    )

    await database.connect()

    app.state.database = database

    try:
        yield
    finally:
        await app.state.http_client.aclose()
        await database.close()

        logger.info(
            "Encerrando %s.",
            settings.app_name,
        )


app = FastAPI(
    title=settings.app_name,
    description=(
        "API para integração com OWS, GeoServer, "
        "banco de dados e serviços da Plataforma Araticum."
    ),
    version=settings.app_version,
    debug=settings.app_debug,
    lifespan=lifespan,
)

frontend_dir = Path("/app/frontend")
frontend_index = frontend_dir / "index.html"
frontend_assets = frontend_dir / "assets"
if frontend_assets.is_dir():
    app.mount("/assets", StaticFiles(directory=frontend_assets), name="frontend-assets")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApplicationError)
async def application_error_handler(
    request: Request,
    exception: ApplicationError,
) -> JSONResponse:
    logger.warning(
        "Erro da aplicação em %s: %s",
        request.url.path,
        exception.message,
    )

    return JSONResponse(
        status_code=exception.status_code,
        content={
            "error": {
                "code": exception.code,
                "message": exception.message,
                "details": exception.details,
            }
        },
    )


@app.exception_handler(Exception)
async def unexpected_error_handler(
    request: Request,
    exception: Exception,
) -> JSONResponse:
    logger.exception(
        "Erro inesperado em %s.",
        request.url.path,
    )

    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "internal_server_error",
                "message": "Ocorreu um erro interno na aplicação.",
            }
        },
    )


@app.get("/", tags=["Application"])
async def root():
    if frontend_index.is_file():
        return FileResponse(frontend_index)
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "status": "running",
        "documentation": "/docs",
    }


app.include_router(
    api_router,
    prefix=settings.api_v1_prefix,
)
