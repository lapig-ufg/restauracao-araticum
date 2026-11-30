from app.database.query_runner import DatabaseQuery

DEFAULT_TYPE = "biome"
DEFAULT_VALUE = "CERRADO"


def _text_default_params() -> str:
    return DEFAULT_TYPE + " ILIKE '" + DEFAULT_VALUE + "'"


def extent(
    *,
    region_type: str,
    key: str,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="extent",
            sql=f"""
                SELECT
                    type,
                    value,
                    text,
                    geom_json_mask IS NOT NULL
                        AS has_mask,
                    LENGTH(
                        geom_json_mask::text
                    ) AS geojson_length,
                    geom_json_mask::text
                        AS geojson
                FROM public.regions_geom
                WHERE LOWER(TRIM(type))
                    = LOWER(TRIM('{region_type}'))
                  AND UPPER(TRIM(value))
                    = UPPER(TRIM('{key}'))
                LIMIT 1
            """,
            single_row=True,
        ),
    ]


def search(
    *,
    key: str,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="search",
            sql=f"""
                WITH priority_search AS (
                    SELECT DISTINCT
                        CONCAT_WS(' - ', text, uf) AS text,
                        value,
                        type,
                        1 AS priority
                    FROM v_regions_geom_cerrado_cities_states
                    WHERE unaccent(text)
                        ILIKE unaccent('{key}')
                      AND type NOT IN ('country', 'biome')

                    UNION ALL

                    SELECT DISTINCT
                        CONCAT_WS(' - ', text, uf) AS text,
                        value,
                        type,
                        2 AS priority
                    FROM v_regions_geom_cerrado_cities_states
                    WHERE unaccent(text)
                        ILIKE unaccent('{key}%')
                      AND type NOT IN ('country', 'biome')
                )
                SELECT *
                FROM priority_search
                ORDER BY priority ASC
                LIMIT 10
            """,
        ),
    ]


def searchregion(
    *,
    key: str,
    region_type: str,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="search",
            sql=f"""
                SELECT
                    text,
                    value,
                    type
                FROM regions_geom
                WHERE unaccent(value)
                    ILIKE unaccent('{key}%')
                  AND type = ('{region_type}')
                LIMIT 10
            """,
        ),
    ]


def cdgeocmu(
    *,
    key: str | int,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="search",
            sql=f"""
                SELECT
                    text,
                    value,
                    type,
                    cd_geocmu
                FROM regions
                WHERE cd_geocmu = {key}
                LIMIT 10
            """,
        ),
    ]


def cars(
    *,
    key: str,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="lapig",
            id="search",
            sql=f"""
                SELECT
                    cod_car AS text,
                    area_ha,
                    ST_AsGeoJSON(geom) AS geojson
                FROM geo_car_imovel
                WHERE {_text_default_params()}
                  AND unaccent(cod_car)
                    ILIKE unaccent('{key}%')
                ORDER BY area_ha DESC
                LIMIT 10
            """,
        ),
    ]


def ucs(
    *,
    key: str,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="search",
            sql=f"""
                SELECT
                    nome || ' - ' || uf AS text,
                    uf,
                    cd_geocmu,
                    ST_AsGeoJSON(geom) AS geojson
                FROM ucs
                WHERE {_text_default_params()}
                  AND unaccent(nome)
                    ILIKE unaccent('%{key}%')
                ORDER BY nome ASC
                LIMIT 10
            """,
        ),
    ]
