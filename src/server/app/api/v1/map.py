import json
from typing import Annotated, Any

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
)
from starlette.background import BackgroundTask
from starlette.responses import (
    JSONResponse,
    Response,
    StreamingResponse,
)

from app.api.dependencies import (
    get_map_service,
    get_ows_client,
)
from app.integrations.ows.client import (
    OWSClient,
)
from app.schemas.descriptor import (
    MapDescriptorResponse,
)
from app.services.map_service import (
    MapService,
)

router = APIRouter(
    prefix="/map",
    tags=["Map"],
)


ALLOWED_DOWNLOAD_FORMATS = {
    "shp",
    "gpkg",
    "csv",
    "raster",
}


@router.get(
    "/descriptor",
    response_model=MapDescriptorResponse,
)
async def get_descriptor(
    service: Annotated[
        MapService,
        Depends(get_map_service),
    ],
    language: Annotated[
        str,
        Query(alias="lang"),
    ] = "pt",
) -> MapDescriptorResponse:
    return await service.get_descriptor(language)


def validate_download_payload(
    payload: object,
) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=422,
            detail=("O payload do download deve ser um objeto JSON."),
        )

    layer = payload.get("layer")
    selected_filter = payload.get("filter")
    region = payload.get("region")
    download_format = payload.get("typeDownload")

    if not isinstance(layer, dict):
        raise HTTPException(
            status_code=422,
            detail=("A configuração da camada é obrigatória."),
        )

    if not isinstance(
        selected_filter,
        dict,
    ):
        raise HTTPException(
            status_code=422,
            detail=("O filtro da camada é obrigatório."),
        )

    if not isinstance(region, dict):
        raise HTTPException(
            status_code=422,
            detail=("A região do download é obrigatória."),
        )

    if (
        not isinstance(
            download_format,
            str,
        )
        or download_format not in ALLOWED_DOWNLOAD_FORMATS
    ):
        raise HTTPException(
            status_code=422,
            detail=("Formato de download não permitido."),
        )

    value_type = layer.get("valueType")

    if not isinstance(
        value_type,
        str,
    ):
        raise HTTPException(
            status_code=422,
            detail=("A camada não possui valueType válido."),
        )

    filter_value = selected_filter.get("valueFilter")

    if not isinstance(
        filter_value,
        str,
    ):
        raise HTTPException(
            status_code=422,
            detail=("O filtro não possui valueFilter válido."),
        )

    layer["filterSelected"] = filter_value

    layer["visible"] = True

    download_config = layer.get("download")

    if not isinstance(
        download_config,
        dict,
    ):
        download_config = {}

        layer["download"] = download_config

    layer_type_name = (
        download_config.get("layerTypeName")
        or download_config.get("layertypename")
        or value_type
    )

    download_config["layerTypeName"] = layer_type_name

    download_config["loading"] = True

    return payload


async def upstream_error_message(
    upstream_response: Any,
) -> str:
    content = await upstream_response.aread()

    text = content.decode(
        "utf-8",
        errors="replace",
    )

    content_type = upstream_response.headers.get(
        "content-type",
        "",
    )

    if "application/json" not in content_type:
        return text.strip() or "O serviço de download retornou um erro."

    try:
        error_payload = json.loads(text)
    except ValueError:
        return text.strip() or "O serviço de download retornou JSON inválido."

    if not isinstance(
        error_payload,
        dict,
    ):
        return text

    return str(
        error_payload.get("detail")
        or error_payload.get("msg")
        or error_payload.get("message")
        or text
    )


@router.post(
    "/download",
    response_model=None,
)
async def download_map_layer(
    request: Request,
    ows_client: Annotated[
        OWSClient,
        Depends(get_ows_client),
    ],
) -> JSONResponse | StreamingResponse:
    try:
        raw_payload = await request.json()
    except (
        json.JSONDecodeError,
        UnicodeDecodeError,
    ) as exception:
        raise HTTPException(
            status_code=400,
            detail=("O corpo da requisição não contém JSON válido."),
        ) from exception

    payload = validate_download_payload(raw_payload)

    layer = payload["layer"]

    print(
        "Download encaminhado ao OWS:",
        {
            "valueType": layer.get("valueType"),
            "layerTypeName": (
                layer.get(
                    "download",
                    {},
                ).get("layerTypeName")
            ),
            "filterSelected": layer.get("filterSelected"),
            "visible": layer.get("visible"),
            "filter": payload.get("filter"),
            "region": payload.get("region"),
            "typeDownload": payload.get("typeDownload"),
        },
    )

    upstream_response = await ows_client.download(payload)

    if not (200 <= upstream_response.status_code < 300):
        try:
            message = await upstream_error_message(upstream_response)

            print(
                "Erro retornado pelo serviço de download:",
                {
                    "status": (upstream_response.status_code),
                    "url": str(upstream_response.url),
                    "message": message,
                },
            )

            raise HTTPException(
                status_code=(upstream_response.status_code),
                detail=message,
            )
        finally:
            await upstream_response.aclose()

    upstream_content_type = upstream_response.headers.get(
        "content-type",
        "",
    )
    if "application/json" in upstream_content_type:
        try:
            content = await upstream_response.aread()

            try:
                response_payload = json.loads(
                    content.decode(
                        "utf-8",
                        errors="replace",
                    )
                )
            except ValueError as exception:
                raise HTTPException(
                    status_code=502,
                    detail=("O serviço de download retornou JSON inválido."),
                ) from exception

            if not isinstance(
                response_payload,
                dict,
            ):
                raise HTTPException(
                    status_code=502,
                    detail=("O serviço de download retornou uma estrutura inválida."),
                )

            download_url = response_payload.get("url")

            if (
                not isinstance(
                    download_url,
                    str,
                )
                or not download_url
            ):
                raise HTTPException(
                    status_code=502,
                    detail=(
                        response_payload.get("detail")
                        or response_payload.get("msg")
                        or response_payload.get("message")
                        or ("O serviço de download não retornou a URL do arquivo.")
                    ),
                )

            print(
                "Arquivo de download gerado:",
                {
                    "file_name": (response_payload.get("file_name")),
                    "size": (response_payload.get("size")),
                    "url": download_url,
                },
            )

            return JSONResponse(
                content=response_payload,
                status_code=200,
            )
        finally:
            await upstream_response.aclose()

    content_type = upstream_content_type or "application/octet-stream"

    response_headers: dict[
        str,
        str,
    ] = {}

    content_disposition = upstream_response.headers.get("content-disposition")

    if content_disposition:
        response_headers["Content-Disposition"] = content_disposition

    content_length = upstream_response.headers.get("content-length")

    if content_length:
        response_headers["Content-Length"] = content_length

    return StreamingResponse(
        upstream_response.aiter_raw(),
        media_type=content_type,
        headers=response_headers,
        background=BackgroundTask(upstream_response.aclose),
    )
