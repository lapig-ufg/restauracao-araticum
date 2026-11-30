from typing import Literal

from app.database.query_runner import (
    DatabaseQuery,
)

RegionFilterColumn = Literal[
    "bioma",
    "municipio",
    "estado",
    "cd_geocmu",
    "uf",
]


ALLOWED_REGION_FILTER_COLUMNS: set[str] = {
    "bioma",
    "municipio",
    "estado",
    "cd_geocmu",
    "uf",
}


def largest(
    *,
    amount: int,
    filter_column: str | None = None,
    filter_value: str | None = None,
) -> list[DatabaseQuery]:
    safe_amount = max(
        1,
        min(amount, 100),
    )

    condition = ""
    params: list[object] = [
        safe_amount,
    ]

    if filter_column is not None:
        if filter_column not in ALLOWED_REGION_FILTER_COLUMNS:
            raise ValueError("Coluna de filtro não permitida.")

        if filter_value is None or not filter_value.strip():
            raise ValueError("O valor do filtro é obrigatório.")

        condition = f"WHERE {filter_column}::text = $2"

        params.append(filter_value.strip())

    return [
        DatabaseQuery(
            source="lapig",
            id="largest_cities",
            sql=f"""
                SELECT
                    bioma,
                    municipio,
                    estado,
                    cd_geocmu,
                    uf,
                    mun_ha
                FROM regions
                {condition}
                ORDER BY mun_ha DESC
                LIMIT $1
            """,
            params=tuple(params),
        ),
        DatabaseQuery(
            source="general",
            id="teste",
            sql="""
                SELECT *
                FROM regions_geom
                LIMIT $1
            """,
            params=(safe_amount,),
        ),
    ]
