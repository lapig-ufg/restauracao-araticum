from dataclasses import dataclass

from app.database.query_runner import (
    DatabaseQuery,
)

DEFAULT_GALLERY_COLUMN = "tag_1"
DEFAULT_GALLERY_TAG = "Pastagem"


@dataclass(
    frozen=True,
    slots=True,
)
class GalleryFilter:
    column: str
    tag: str


def tags() -> list[DatabaseQuery]:
    return [
        DatabaseQuery(
            source="lapig",
            id="tags",
            sql="""
                SELECT
                    col,
                    tag
                FROM galeria_tags
                WHERE tag IS NOT NULL
                ORDER BY col, tag
            """,
        ),
    ]


def images(
    *,
    filters: list[GalleryFilter],
    allowed_columns: set[str],
) -> list[DatabaseQuery]:
    normalized_filters = (
        filters
        if filters
        else [
            GalleryFilter(
                column=(DEFAULT_GALLERY_COLUMN),
                tag=DEFAULT_GALLERY_TAG,
            )
        ]
    )

    conditions: list[str] = []
    params: list[object] = []

    for index, gallery_filter in enumerate(
        normalized_filters,
        start=1,
    ):
        column = gallery_filter.column.strip()

        tag = gallery_filter.tag.strip()

        if column not in allowed_columns:
            raise ValueError(f"Coluna de tag não permitida: {column}.")

        if not tag:
            raise ValueError("A tag do filtro é obrigatória.")

        conditions.append(f"{column} ILIKE ${index}")

        params.append(f"%{tag}%")

    where_clause = " AND ".join(conditions)

    return [
        DatabaseQuery(
            source="lapig",
            id="images",
            sql=f"""
                SELECT
                    *,
                    TO_CHAR(
                        data,
                        'DD/MM/YYYY HH24:MI:SS'
                    ) AS data
                FROM galeria_atlas
                WHERE {where_clause}
            """,
            params=tuple(params),
        ),
    ]
