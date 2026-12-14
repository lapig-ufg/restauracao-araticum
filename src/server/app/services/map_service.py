import json
from pathlib import Path
from typing import Any

from app.integrations.ows.client import (
    JsonPayload,
    OWSClient,
)
from app.schemas.descriptor import (
    MapDescriptorResponse,
)


class MapService:
    def __init__(
        self,
        ows_client: OWSClient,
    ) -> None:
        self.ows_client = ows_client

        self.descriptors_path = Path(__file__).resolve().parents[1] / "descriptors"

    async def get_descriptor(
        self,
        language: str,
    ) -> MapDescriptorResponse:
        language = language if language in {"pt", "en"} else "pt"

        (
            remote_layers,
            remote_basemaps,
            remote_limits,
        ) = await self.ows_client.get_map_data(language)

        layer_index = self._build_index(remote_layers)

        basemap_index = self._build_index(remote_basemaps)

        limit_index = self._build_index(remote_limits)

        downloads_config = self._load_json(self.descriptors_path / "downloads.json")

        self._apply_download_config(
            layer_index,
            downloads_config,
        )

        groups = [
            self._build_group(
                group,
                layer_index,
                language,
            )
            for group in self._load_groups()
        ]

        basemaps_config = self._load_json(self.descriptors_path / "basemaps.json")

        limits_config = self._load_json(
            self.descriptors_path / "limites" / "limits.json"
        )

        coordinate_grid_config = self._load_json(
            self.descriptors_path / "limites" / "coordinate_grid.json"
        )

        basemaps = self._build_basemaps(
            basemaps_config,
            basemap_index,
            language,
        )

        selected_basemap_id = self._selected_basemap_id(
            basemaps_config,
            basemaps,
        )

        limits = self._build_items(
            limits_config,
            limit_index,
            language,
        )

        coordinate_grid = self._build_coordinate_grid(
            coordinate_grid_config,
            language,
        )

        return MapDescriptorResponse(
            groups=groups,
            basemaps=basemaps,
            selectedBasemapId=(selected_basemap_id),
            limits=limits,
            coordinateGrid=coordinate_grid,
            tileHosts=(self.ows_client.tile_hosts),
            owsServiceUrl=(self.ows_client.service_url),
        )

    def _build_index(
        self,
        payload: JsonPayload,
    ) -> dict[str, dict[str, Any]]:
        index: dict[
            str,
            dict[str, Any],
        ] = {}

        collections = payload.values() if isinstance(payload, dict) else [payload]

        for collection in collections:
            if not isinstance(
                collection,
                list,
            ):
                continue

            for item in collection:
                if not isinstance(
                    item,
                    dict,
                ):
                    continue

                value_type = item.get("valueType")

                if (
                    isinstance(
                        value_type,
                        str,
                    )
                    and value_type not in index
                ):
                    index[value_type] = item

        return index

    def _load_groups(
        self,
    ) -> list[dict[str, Any]]:
        groups_path = self.descriptors_path / "groups"

        return [self._load_json(path) for path in sorted(groups_path.glob("*.json"))]

    def _load_json(
        self,
        path: Path,
    ) -> dict[str, Any]:
        with path.open(
            "r",
            encoding="utf-8",
        ) as file:
            payload = json.load(file)

        if not isinstance(
            payload,
            dict,
        ):
            raise ValueError(f"O descritor {path.name} deve ser um objeto JSON.")

        return payload

    def climate_download_species(self, value_type: str) -> str | None:
        config = self._load_json(self.descriptors_path / "downloads.json")
        return config["layers"].get(value_type, {}).get("climateSpecies")

    def regeneration_download_file(self, value_type: str) -> str | None:
        config = self._load_json(self.descriptors_path / "downloads.json")
        return config["layers"].get(value_type, {}).get("regenerationFile")

    def _apply_download_config(
        self,
        index: dict[
            str,
            dict[str, Any],
        ],
        config: dict[str, Any],
    ) -> None:
        layer_configs = config.get(
            "layers",
            {},
        )

        if not isinstance(
            layer_configs,
            dict,
        ):
            return

        for (
            visual_value_type,
            settings,
        ) in layer_configs.items():
            if not isinstance(
                settings,
                dict,
            ):
                continue

            item = index.get(visual_value_type)

            if not item:
                continue

            download = item.get(
                "download",
                {},
            )

            if not isinstance(
                download,
                dict,
            ):
                download = {}

            download_value_type = settings.get("valueType") or visual_value_type

            layer_type_name = settings.get("layerTypeName") or download_value_type

            download["valueType"] = download_value_type

            download["layerTypeName"] = layer_type_name

            formats = settings.get("formats")

            if isinstance(
                formats,
                dict,
            ):
                for format_name in (
                    "csv",
                    "shp",
                    "gpkg",
                    "raster",
                    "geojson",
                ):
                    if format_name in formats:
                        download[format_name] = bool(formats[format_name])

            item["download"] = download

    def _build_group(
        self,
        config: dict[str, Any],
        index: dict[
            str,
            dict[str, Any],
        ],
        language: str,
    ) -> dict[str, Any]:
        layers: list[dict[str, Any]] = []

        for selection in config.get(
            "layers",
            [],
        ):
            if not isinstance(
                selection,
                dict,
            ):
                continue

            layer = self._build_layer(
                selection,
                index,
                language,
            )

            if layer:
                layers.append(layer)

        return {
            "idGroup": config["idGroup"],
            "labelGroup": self._label(
                config.get("labelGroup"),
                language,
            ),
            "groupExpanded": bool(
                config.get(
                    "groupExpanded",
                    False,
                )
            ),
            "layers": layers,
        }

    def _build_layer(
        self,
        selection: dict[str, Any],
        index: dict[
            str,
            dict[str, Any],
        ],
        language: str,
    ) -> dict[str, Any] | None:
        type_ids = selection.get(
            "types",
            [],
        )

        if not isinstance(
            type_ids,
            list,
        ):
            return None

        types = [
            index[type_id]
            for type_id in type_ids
            if (isinstance(type_id, str) and type_id in index)
        ]

        if not types:
            return None

        selected_type = selection.get("selectedType")

        if (
            not isinstance(
                selected_type,
                str,
            )
            or selected_type not in type_ids
        ):
            selected_type = type_ids[0]

        return {
            "idLayer": selection["idLayer"],
            "labelLayer": self._label(
                selection.get("labelLayer"),
                language,
            ),
            "visible": bool(
                selection.get(
                    "visible",
                    False,
                )
            ),
            "selectedType": selected_type,
            "types": types,
        }

    def _build_basemaps(
        self,
        config: dict[str, Any],
        index: dict[
            str,
            dict[str, Any],
        ],
        language: str,
    ) -> list[dict[str, Any]]:
        basemaps: list[dict[str, Any]] = []

        for selection in config.get(
            "items",
            [],
        ):
            if not isinstance(
                selection,
                dict,
            ):
                continue

            item_id = selection.get("id")

            if not isinstance(
                item_id,
                str,
            ):
                continue

            remote_item = index.get(item_id)

            if remote_item:
                item = dict(remote_item)
            else:
                item = self._local_basemap_item(item_id)

            item["valueType"] = item_id

            item["viewValueType"] = self._label(
                selection.get("label"),
                language,
            )

            item["visible"] = bool(
                selection.get(
                    "visible",
                    False,
                )
            )

            item["provider"] = selection.get("provider")

            item["style"] = selection.get("style")

            item["requiresToken"] = bool(
                selection.get(
                    "requiresToken",
                    False,
                )
            )

            basemaps.append(item)

        return basemaps

    def _local_basemap_item(
        self,
        item_id: str,
    ) -> dict[str, Any]:
        return {
            "valueType": item_id,
            "type": "basemap",
            "origin": {
                "sourceService": ("external"),
                "typeOfTMS": "xyz",
            },
            "wfsMapCard": {
                "show": False,
                "displayMapCardAttributes": {
                    "column": "",
                    "label": "",
                    "columnType": "",
                },
            },
            "opacity": 1,
            "metadata": [],
        }

    def _selected_basemap_id(
        self,
        config: dict[str, Any],
        basemaps: list[dict[str, Any]],
    ) -> str | None:
        selected_type = config.get("selectedType")

        available_ids = {basemap.get("valueType") for basemap in basemaps}

        if (
            isinstance(
                selected_type,
                str,
            )
            and selected_type in available_ids
        ):
            return selected_type

        if basemaps:
            first_id = basemaps[0].get("valueType")

            if isinstance(
                first_id,
                str,
            ):
                return first_id

        return None

    def _build_items(
        self,
        config: dict[str, Any],
        index: dict[
            str,
            dict[str, Any],
        ],
        language: str,
    ) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []

        for selection in config.get(
            "items",
            [],
        ):
            if not isinstance(
                selection,
                dict,
            ):
                continue

            item_id = selection.get("id")

            if (
                not isinstance(
                    item_id,
                    str,
                )
                or item_id not in index
            ):
                continue

            item = dict(index[item_id])

            item["viewValueType"] = self._label(
                selection.get("label"),
                language,
            )

            item["visible"] = bool(
                selection.get(
                    "visible",
                    False,
                )
            )

            items.append(item)

        return items

    def _build_coordinate_grid(
        self,
        config: dict[str, Any],
        language: str,
    ) -> dict[str, Any]:
        stroke_config = config.get(
            "stroke",
            {},
        )

        if not isinstance(
            stroke_config,
            dict,
        ):
            stroke_config = {}

        line_dash = stroke_config.get(
            "lineDash",
            [
                3,
                5,
            ],
        )

        if not isinstance(
            line_dash,
            list,
        ):
            line_dash = [
                3,
                5,
            ]

        normalized_line_dash: list[float] = []

        for value in line_dash:
            if isinstance(
                value,
                int | float,
            ):
                normalized_line_dash.append(float(value))

        if not normalized_line_dash:
            normalized_line_dash = [
                3.0,
                5.0,
            ]

        return {
            "id": str(
                config.get(
                    "id",
                    "coordinate_grid",
                )
            ),
            "label": self._label(
                config.get("label"),
                language,
            ),
            "sectionLabel": self._label(
                config.get("sectionLabel"),
                language,
            ),
            "type": str(
                config.get(
                    "type",
                    "client-option",
                )
            ),
            "visible": bool(
                config.get(
                    "visible",
                    False,
                )
            ),
            "showLabels": bool(
                config.get(
                    "showLabels",
                    True,
                )
            ),
            "wrapX": bool(
                config.get(
                    "wrapX",
                    False,
                )
            ),
            "targetSize": self._safe_int(
                config.get("targetSize"),
                default=120,
                minimum=20,
                maximum=500,
            ),
            "maxLines": self._safe_int(
                config.get("maxLines"),
                default=100,
                minimum=1,
                maximum=500,
            ),
            "zIndex": self._safe_int(
                config.get("zIndex"),
                default=1000,
                minimum=0,
                maximum=10000,
            ),
            "stroke": {
                "color": str(
                    stroke_config.get(
                        "color",
                        ("rgba(63, 76, 47, 0.55)"),
                    )
                ),
                "width": self._safe_float(
                    stroke_config.get("width"),
                    default=1.0,
                    minimum=0.1,
                    maximum=20.0,
                ),
                "lineDash": (normalized_line_dash),
            },
        }

    def _safe_int(
        self,
        value: object,
        *,
        default: int,
        minimum: int,
        maximum: int,
    ) -> int:
        try:
            normalized = int(value)
        except (
            TypeError,
            ValueError,
        ):
            return default

        return max(
            minimum,
            min(normalized, maximum),
        )

    def _safe_float(
        self,
        value: object,
        *,
        default: float,
        minimum: float,
        maximum: float,
    ) -> float:
        try:
            normalized = float(value)
        except (
            TypeError,
            ValueError,
        ):
            return default

        return max(
            minimum,
            min(normalized, maximum),
        )

    def _label(
        self,
        value: object,
        language: str,
    ) -> str:
        if isinstance(
            value,
            dict,
        ):
            label = value.get(language) or value.get("pt")

            return str(label or "")

        return str(value or "")
