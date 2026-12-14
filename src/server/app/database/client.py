from collections.abc import AsyncIterator
from typing import Any, Literal

import asyncpg

DatabaseName = Literal["lapig", "general"]


class DatabaseClient:
    def __init__(
        self,
        *,
        lapig_dsn: str | None,
        general_dsn: str | None,
        min_pool_size: int = 1,
        max_pool_size: int = 5,
        command_timeout: float = 30.0,
    ) -> None:
        self.lapig_dsn = lapig_dsn
        self.general_dsn = general_dsn
        self.min_pool_size = min_pool_size
        self.max_pool_size = max_pool_size
        self.command_timeout = command_timeout
        self.pool_lapig: asyncpg.Pool | None = None
        self.pool_general: asyncpg.Pool | None = None

    async def connect(self) -> None:
        if self.lapig_dsn:
            self.pool_lapig = await self._create_pool(self.lapig_dsn)

        if self.general_dsn:
            self.pool_general = await self._create_pool(self.general_dsn)

    async def close(self) -> None:
        if self.pool_lapig is not None:
            await self.pool_lapig.close()
            self.pool_lapig = None

        if self.pool_general is not None:
            await self.pool_general.close()
            self.pool_general = None

    async def fetch(
        self,
        database: DatabaseName,
        query: str,
        *args: Any,
    ) -> list[dict[str, Any]]:
        pool = self._get_pool(database)

        async with pool.acquire() as connection:
            rows = await connection.fetch(query, *args)

        return [dict(row) for row in rows]

    async def iterate(
        self,
        database: DatabaseName,
        query: str,
        *args: Any,
    ) -> AsyncIterator[asyncpg.Record]:
        async with self._get_pool(database).acquire() as connection:
            async with connection.transaction(readonly=True):
                async for row in connection.cursor(query, *args):
                    yield row

    async def fetchrow(
        self,
        database: DatabaseName,
        query: str,
        *args: Any,
    ) -> dict[str, Any] | None:
        pool = self._get_pool(database)

        async with pool.acquire() as connection:
            row = await connection.fetchrow(query, *args)

        return dict(row) if row is not None else None

    async def fetchval(
        self,
        database: DatabaseName,
        query: str,
        *args: Any,
    ) -> Any:
        pool = self._get_pool(database)

        async with pool.acquire() as connection:
            return await connection.fetchval(query, *args)

    def is_configured(self, database: DatabaseName) -> bool:
        if database == "lapig":
            return bool(self.lapig_dsn)

        return bool(self.general_dsn)

    def is_connected(self, database: DatabaseName) -> bool:
        if database == "lapig":
            return self.pool_lapig is not None

        return self.pool_general is not None

    async def _create_pool(self, dsn: str) -> asyncpg.Pool:
        return await asyncpg.create_pool(
            dsn=dsn,
            min_size=self.min_pool_size,
            max_size=self.max_pool_size,
            command_timeout=self.command_timeout,
        )

    def _get_pool(self, database: DatabaseName) -> asyncpg.Pool:
        pool = self.pool_lapig if database == "lapig" else self.pool_general

        if pool is None:
            raise RuntimeError(f"O banco {database} não está conectado.")

        return pool
