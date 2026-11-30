from typing import Any

from pydantic import BaseModel, Field


class MapDescriptorResponse(BaseModel):
    groups: list[dict[str, Any]] = Field(
        default_factory=list,
    )

    basemaps: list[dict[str, Any]] = Field(
        default_factory=list,
    )

    selectedBasemapId: str | None = None

    limits: list[dict[str, Any]] = Field(
        default_factory=list,
    )

    coordinateGrid: dict[
        str,
        Any,
    ] = Field(
        default_factory=dict,
    )

    tileHosts: list[str] = Field(
        default_factory=list,
    )

    owsServiceUrl: str | None = None

    regionFilterDefault: dict[
        str,
        str,
    ] = Field(
        default_factory=lambda: {
            "type": "biome",
            "id": "cerrado",
        }
    )
