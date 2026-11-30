from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import quote_plus

from pydantic import Field
from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
)

API_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = API_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "Plataforma Araticum API"
    app_version: str = "0.3.0"

    app_env: Literal[
        "development",
        "testing",
        "production",
    ] = "development"

    app_debug: bool = True

    api_v1_prefix: str = "/api/v1"

    host: str = "127.0.0.1"

    port: int = Field(
        default=8000,
        ge=1,
        le=65535,
    )

    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )

    ows_api_url: str | None = None

    ows_service_url: str | None = None

    ows_tile_hosts: list[str] = Field(
        default_factory=list,
    )

    ows_connect_timeout_seconds: float = Field(
        default=5.0,
        gt=0,
        le=60,
    )

    ows_read_timeout_seconds: float = Field(
        default=30.0,
        gt=0,
        le=300,
    )

    ows_write_timeout_seconds: float = Field(
        default=30.0,
        gt=0,
        le=300,
    )

    ows_pool_timeout_seconds: float = Field(
        default=5.0,
        gt=0,
        le=60,
    )

    ows_verify_ssl: bool = True

    ows_wms_version: str = "1.1.1"

    pg_user: str | None = None
    pg_host: str | None = None
    pg_password: str | None = None

    pg_port: int = Field(
        default=5432,
        ge=1,
        le=65535,
    )

    pg_debug: bool = False

    pg_database_lapig: str | None = None
    pg_database_general: str | None = None

    pg_min_pool_size: int = Field(
        default=1,
        ge=1,
        le=20,
    )

    pg_max_pool_size: int = Field(
        default=5,
        ge=1,
        le=50,
    )

    pg_command_timeout_seconds: float = Field(
        default=30.0,
        gt=0,
        le=300,
    )

    database_url: str | None = None

    download_api_url: str = Field(
        default=("https://download.lapig.iesa.ufg.br/api/download/"),
        validation_alias="DOWNLOAD_API_URL",
    )

    @property
    def lapig_database_url(
        self,
    ) -> str | None:
        return self._build_database_url(self.pg_database_lapig)

    @property
    def general_database_url(
        self,
    ) -> str | None:
        return self._build_database_url(self.pg_database_general)

    def _build_database_url(
        self,
        database_name: str | None,
    ) -> str | None:
        if (
            self.pg_user is None
            or self.pg_host is None
            or self.pg_password is None
            or database_name is None
        ):
            return None

        user = quote_plus(self.pg_user)

        password = quote_plus(self.pg_password)

        database = quote_plus(database_name)

        return (
            f"postgresql://{user}:{password}@{self.pg_host}:{self.pg_port}/{database}"
        )

    @property
    def is_development(
        self,
    ) -> bool:
        return self.app_env == "development"

    @property
    def is_testing(
        self,
    ) -> bool:
        return self.app_env == "testing"

    @property
    def is_production(
        self,
    ) -> bool:
        return self.app_env == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
