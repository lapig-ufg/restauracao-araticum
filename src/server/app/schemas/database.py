from pydantic import BaseModel


class DatabaseConnectionStatus(BaseModel):
    configured: bool
    reachable: bool
    error: str | None = None


class DatabaseStatusResponse(BaseModel):
    lapig: DatabaseConnectionStatus
    general: DatabaseConnectionStatus
