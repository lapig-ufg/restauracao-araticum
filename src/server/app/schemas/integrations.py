from pydantic import BaseModel


class IntegrationStatus(BaseModel):
    name: str
    configured: bool
    reachable: bool
    status_code: int | None = None
    response_time_ms: float | None = None
    content_type: str | None = None
    error_code: str | None = None


class OWSIntegrationsStatus(BaseModel):
    metadata_api: IntegrationStatus
    service: IntegrationStatus
    tile_hosts_configured: int
