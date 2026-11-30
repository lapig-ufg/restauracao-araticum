from typing import Literal

from app.database.query_runner import (
    DatabaseQuery,
)

RegionType = Literal[
    "country",
    "city",
    "state",
    "biome",
    "fronteira",
]


def _get_region_filter(
    region_type: RegionType,
    region_value: str | None,
) -> tuple[str, tuple[str, ...]]:
    if region_type == "country":
        return "1 = 1", ()

    if not region_value:
        raise ValueError("O valor da região é obrigatório.")

    normalized_value = region_value.strip()

    if not normalized_value:
        raise ValueError("O valor da região é obrigatório.")

    if region_type == "city":
        return (
            "cd_geocmu = $1",
            (normalized_value,),
        )

    if region_type == "state":
        return (
            "UPPER(uf) = UPPER($1)",
            (normalized_value,),
        )

    if region_type == "biome":
        return (
            "UPPER(bioma) = UPPER($1)",
            (normalized_value,),
        )

    if region_type == "fronteira":
        frontier_filters = {
            "amz_legal": "amaz_legal = 1",
            "matopiba": "matopiba = 1",
            "arcodesmat": "arcodesmat = 1",
        }

        frontier_key = normalized_value.lower()

        frontier_filter = frontier_filters.get(frontier_key)

        if frontier_filter is None:
            raise ValueError(
                "Fronteira não suportada. Use amz_legal, MATOPIBA ou ARCODESMAT."
            )

        return frontier_filter, ()

    raise ValueError("Tipo de região não suportado.")


def resumo(
    *,
    region_type: RegionType,
    region_value: str | None,
) -> list[DatabaseQuery]:
    region_filter, params = _get_region_filter(
        region_type,
        region_value,
    )

    return [
        DatabaseQuery(
            id="region",
            source="lapig",
            sql=f"""
                SELECT
                    COALESCE(
                        CAST(
                            SUM(pol_ha)
                            AS DOUBLE PRECISION
                        ),
                        0
                    ) AS area_region
                FROM new_regions
                WHERE {region_filter}
            """,
            params=params,
            single_row=True,
        ),
        DatabaseQuery(
            id="restoration",
            source="lapig",
            sql=f"""
                SELECT
                    COALESCE(
                        CAST(
                            ST_Area(
                                ST_Union(
                                    ST_MakeValid(
                                        geom
                                    )
                                )::geography
                            ) / 10000
                            AS DOUBLE PRECISION
                        ),
                        0
                    ) AS value
                FROM araticum_restauracao_2026
                WHERE {region_filter}
                AND geom IS NOT NULL
                AND NOT ST_IsEmpty(
                    geom
                )
            """,
            params=params,
            single_row=True,
        ),
        DatabaseQuery(
            id="methods",
            source="lapig",
            sql=f"""
                SELECT
                    CASE
                        WHEN metprinc IS NULL
                        OR TRIM(metprinc) = ''
                        OR UPPER(
                            TRIM(metprinc)
                        ) IN (
                            'NÃO INFORMADO',
                            'NÃO IDENTIFICADO'
                        )
                        THEN 'Sem informação'
                        ELSE metprinc
                    END AS method,

                    CAST(
                        ST_Area(
                            ST_Union(
                                ST_MakeValid(
                                    geom
                                )
                            )::geography
                        ) / 10000
                        AS DOUBLE PRECISION
                    ) AS area_ha,

                    COUNT(*) AS feature_count

                FROM araticum_restauracao_2026

                WHERE {region_filter}
                AND geom IS NOT NULL
                AND NOT ST_IsEmpty(
                    geom
                )

                GROUP BY 1

                ORDER BY area_ha DESC
            """,
            params=params,
        ),
        DatabaseQuery(
            id="ranking",
            source="lapig",
            sql=f"""
                SELECT
                    COALESCE(
                        NULLIF(
                            TRIM(nmprojeto),
                            ''
                        ),
                        'Não informado'
                    ) AS initiative,

                    COALESCE(
                        NULLIF(
                            TRIM(fonte),
                            ''
                        ),
                        'Não informada'
                    ) AS source,

                    CAST(
                        ST_Area(
                            ST_Union(
                                ST_MakeValid(
                                    geom
                                )
                            )::geography
                        ) / 10000
                        AS DOUBLE PRECISION
                    ) AS area_ha,

                    COUNT(*) AS feature_count

                FROM araticum_restauracao_2026

                WHERE {region_filter}
                AND geom IS NOT NULL
                AND NOT ST_IsEmpty(
                    geom
                )

                GROUP BY
                    initiative,
                    source

                ORDER BY area_ha DESC

                LIMIT 100
            """,
            params=params,
        ),
    ]
