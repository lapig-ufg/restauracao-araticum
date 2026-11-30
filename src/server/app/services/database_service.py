from app.database.client import DatabaseClient, DatabaseName
from app.database.queries import DATABASE_HEALTH_QUERY
from app.schemas.database import (
    DatabaseConnectionStatus,
    DatabaseStatusResponse,
)


class DatabaseService:
    def __init__(self, database: DatabaseClient) -> None:
        self.database = database

    async def get_status(self) -> DatabaseStatusResponse:
        return DatabaseStatusResponse(
            lapig=await self._check("lapig"),
            general=await self._check("general"),
        )

    async def _check(
        self,
        database_name: DatabaseName,
    ) -> DatabaseConnectionStatus:
        configured = self.database.is_configured(database_name)

        if not configured:
            return DatabaseConnectionStatus(
                configured=False,
                reachable=False,
                error="Banco não configurado.",
            )

        if not self.database.is_connected(database_name):
            return DatabaseConnectionStatus(
                configured=True,
                reachable=False,
                error="Pool de conexões não iniciado.",
            )

        try:
            value = await self.database.fetchval(
                database_name,
                DATABASE_HEALTH_QUERY,
            )
        except Exception as exception:
            return DatabaseConnectionStatus(
                configured=True,
                reachable=False,
                error=type(exception).__name__,
            )

        return DatabaseConnectionStatus(
            configured=True,
            reachable=value == 1,
        )
