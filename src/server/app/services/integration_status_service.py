import asyncio

from app.core.config import Settings
from app.integrations.ows_metadata.client import OWSMetadataClient
from app.integrations.ows_service.client import OWSServiceClient
from app.schemas.integrations import IntegrationStatus, OWSIntegrationsStatus


class IntegrationStatusService:
    def __init__(
        self,
        metadata_client: OWSMetadataClient,
        service_client: OWSServiceClient,
        settings: Settings,
    ) -> None:
        self.metadata_client = metadata_client
        self.service_client = service_client
        self.settings = settings

    async def get_ows_status(self) -> OWSIntegrationsStatus:
        metadata_probe, service_probe = await asyncio.gather(
            self.metadata_client.probe_status(),
            self.service_client.probe_status(),
        )

        return OWSIntegrationsStatus(
            metadata_api=IntegrationStatus(name="ows_api", **metadata_probe.__dict__),
            service=IntegrationStatus(name="ows_service", **service_probe.__dict__),
            tile_hosts_configured=len(self.settings.ows_tile_hosts),
        )
