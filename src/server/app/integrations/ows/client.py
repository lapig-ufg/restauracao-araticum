import asyncio
from typing import Any

import httpx

from app.integrations.ows.exceptions import OWSClientError

JsonPayload = dict[str, Any] | list[Any]


class OWSClient:
    def __init__(
        self,
        http_client: httpx.AsyncClient,
        api_url: str | None,
        service_url: str | None,
        download_api_url: str | None,
        tile_hosts: list[str],
        wms_version: str,
    ) -> None:
        self.http_client = http_client
        self.api_url = api_url.rstrip("/") if api_url else None
        self.service_url = service_url.rstrip("/") if service_url else None
        self.download_api_url = (
            download_api_url.rstrip("/") if download_api_url else None
        )
        self.tile_hosts = [host.rstrip("/") for host in tile_hosts]
        self.wms_version = wms_version

    async def get_map_data(
        self,
        language: str,
    ) -> tuple[JsonPayload, JsonPayload, JsonPayload]:
        return await asyncio.gather(
            self._get_json("map/layers", language),
            self._get_json("map/basemaps", language),
            self._get_json("map/limits", language),
        )

    async def download(
        self,
        payload: dict[str, Any],
    ) -> httpx.Response:
        if not self.download_api_url:
            raise OWSClientError(
                "A URL do serviço de download não está configurada.",
                code=("download_api_not_configured"),
                status_code=503,
            )

        accept_header = (
            "application/json, "
            "text/plain, "
            "application/octet-stream, "
            "application/zip, "
            "application/geopackage+sqlite3, "
            "text/csv, "
            "image/tiff, "
            "*/*"
        )

        download_url = f"{self.download_api_url.rstrip('/')}/"

        request = self.http_client.build_request(
            method="POST",
            url=download_url,
            json=payload,
            headers={
                "Accept": accept_header,
                "Content-Type": ("application/json"),
            },
        )

        try:
            response = await self.http_client.send(
                request,
                stream=True,
                follow_redirects=True,
            )

            print(
                "Resposta do serviço de download:",
                {
                    "request_url": str(request.url),
                    "final_url": str(response.url),
                    "status": (response.status_code),
                    "content_type": (response.headers.get("content-type")),
                    "content_length": (response.headers.get("content-length")),
                    "content_disposition": (
                        response.headers.get("content-disposition")
                    ),
                    "is_redirect": (response.is_redirect),
                },
            )

            return response

        except httpx.TimeoutException as exception:
            raise OWSClientError(
                "O serviço de download excedeu o tempo de resposta.",
                code="download_timeout",
                status_code=504,
            ) from exception

        except httpx.HTTPError as exception:
            raise OWSClientError(
                "Não foi possível consultar o serviço de download.",
                code="download_request_error",
                status_code=502,
            ) from exception

    async def _get_json(
        self,
        path: str,
        language: str,
    ) -> JsonPayload:
        if not self.api_url:
            raise OWSClientError(
                "A URL da API OWS não está configurada.",
                code="ows_api_not_configured",
                status_code=503,
            )

        try:
            response = await self.http_client.get(
                f"{self.api_url}/{path}",
                params={"lang": language},
            )
            response.raise_for_status()
            payload = response.json()
        except httpx.TimeoutException as exception:
            raise OWSClientError(
                "A API OWS excedeu o tempo de resposta.",
                code="ows_timeout",
                status_code=504,
            ) from exception
        except httpx.HTTPError as exception:
            raise OWSClientError(
                "Não foi possível consultar a API OWS.",
                code="ows_request_error",
            ) from exception
        except ValueError as exception:
            raise OWSClientError(
                "A API OWS retornou JSON inválido.",
                code="ows_invalid_json",
            ) from exception

        if not isinstance(payload, dict | list):
            raise OWSClientError(
                "A API OWS retornou uma estrutura inválida.",
                code="ows_invalid_payload",
            )

        return payload
