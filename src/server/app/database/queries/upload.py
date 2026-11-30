import base64
import json
from typing import Any

from app.database.query_runner import DatabaseQuery


def areainfo(
    *,
    token: str | int,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="regions_pershape",
            sql=f"""
                SELECT
                    s.text,
                    s.type,
                    s.value,
                    s.uf
                FROM regions_geom s
                INNER JOIN upload_shapes up
                    ON ST_Intersects(up.geom, s.geom)
                WHERE s.type NOT IN ('fronteira', 'biome')
                  AND up.token = {token}
                ORDER BY 1 ASC
            """,
        ),
        DatabaseQuery(
            source="general",
            id="area_upload",
            sql=f"""
                SELECT
                    token,
                    SUM(
                        (
                            ST_Area(geom::geography)
                            / 1000000.0
                        ) * 100.0
                    ) AS area_upload
                FROM upload_shapes
                WHERE token = {token}
                GROUP BY 1
            """,
        ),
        DatabaseQuery(
            source="general",
            id="geojson_upload",
            sql=f"""
                SELECT
                    ST_AsGeoJSON(
                        ST_Transform(
                            ST_Multi(
                                ST_Union(geom)
                            ),
                            4674
                        )
                    ) AS geojson
                FROM upload_shapes
                WHERE token = {token}
            """,
            single_row=True,
        ),
    ]


def analysisaraticum(
    *,
    token: str | int,
) -> list[DatabaseQuery]:
    sql_initiaves_pershape = f"""
        SELECT DISTINCT
            organizacao
        FROM or_cerrado_iniciativas_2022_araticum a
        INNER JOIN fdw_general.upload_shapes up
            ON ST_Intersects(a.geom, up.geom)
        WHERE up.token = {token}
    """

    sql_projects_pershape = f"""
        SELECT
            a.projeto,
            a.metodo_padrao,
            SUM(area_ha) AS area_restaurada
        FROM araticum_restauracao a
        INNER JOIN fdw_general.upload_shapes up
            ON ST_Intersects(a.geom, up.geom)
        WHERE up.token = {token}
        GROUP BY 1, 2
    """

    return [
        DatabaseQuery(
            source="lapig",
            id="initiaves_pershape",
            sql=sql_initiaves_pershape,
        ),
        DatabaseQuery(
            source="lapig",
            id="projects_pershape",
            sql=sql_projects_pershape,
        ),
    ]


def findgeojsonbytoken(
    *,
    token: str | int,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="area_upload",
            sql=f"""
                SELECT
                    token,
                    SUM(
                        (
                            ST_Area(geom::geography)
                            / 1000000.0
                        ) * 100.0
                    ) AS area_upload
                FROM upload_shapes
                WHERE token = {token}
                GROUP BY 1
            """,
        ),
        DatabaseQuery(
            source="general",
            id="geojson_upload",
            sql=f"""
                SELECT
                    ST_AsGeoJSON(
                        ST_Transform(
                            ST_Multi(
                                ST_Union(geom)
                            ),
                            4674
                        )
                    ) AS geojson
                FROM upload_shapes
                WHERE token = {token}
            """,
            single_row=True,
        ),
    ]


def getanalysis(
    *,
    token: str | int,
    origin: str,
) -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="general",
            id="return_analysis",
            sql=f"""
                SELECT
                    gid,
                    token,
                    analysis,
                    TO_CHAR(
                        date,
                        'DD/MM/YYYY HH:mm:ss'
                    ) AS data
                FROM area_analysis
                WHERE token = {token}
                  AND unaccent(origin)
                      ILIKE unaccent('{origin}')
                ORDER BY date DESC
                LIMIT 1
            """,
            single_row=True,
        ),
    ]


def saveanalysis(
    *,
    token: str,
    analysis: Any,
    origin: str,
) -> list[DatabaseQuery]:
    analysis_json = json.dumps(
        analysis,
        ensure_ascii=False,
    )

    encoded_analysis = base64.b64encode(analysis_json.encode("utf-8")).decode("ascii")

    return [
        DatabaseQuery(
            source="general",
            id="store",
            sql=(
                "INSERT INTO area_analysis("
                "token, analysis, date, origin"
                ") VALUES ('"
                + token
                + "', '"
                + encoded_analysis
                + "', NOW(), '"
                + origin
                + "') RETURNING token"
            ),
            single_row=True,
        ),
    ]
