from typing import Annotated, Any

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
)
from pydantic import (
    BaseModel,
    Field,
)

from app.api.dependencies import get_database_client
from app.database import DatabaseClient
from app.database.queries.charts import (
    RegionType,
    resumo,
)
from app.database.queries.example import (
    largest,
)
from app.database.queries.gallery import (
    GalleryFilter,
    images,
    tags,
)
from app.database.queries.map import (
    cars,
    cdgeocmu,
    extent,
    search,
    searchregion,
    ucs,
)
from app.database.queries.upload import (
    analysisaraticum,
    areainfo,
    findgeojsonbytoken,
    getanalysis,
    saveanalysis,
)
from app.database.query_runner import run_queries

router = APIRouter(
    prefix="/queries",
    tags=["Queries"],
)

DatabaseDependency = Annotated[
    DatabaseClient,
    Depends(get_database_client),
]

SearchKeyQuery = Annotated[
    str,
    Query(
        min_length=1,
        max_length=200,
    ),
]


TokenQuery = Annotated[
    str,
    Query(
        min_length=1,
        max_length=255,
    ),
]


class SaveAnalysisRequest(BaseModel):
    token: str = Field(
        min_length=1,
        max_length=255,
    )

    analysis: Any

    origin: str = Field(
        min_length=1,
        max_length=255,
    )


RegionTypeQuery = Annotated[
    RegionType,
    Query(alias="typeRegion"),
]

RegionValueQuery = Annotated[
    str | None,
    Query(alias="valueRegion"),
]


class GalleryFilterRequest(BaseModel):
    column: str = Field(
        min_length=1,
        max_length=100,
    )

    tag: str = Field(
        min_length=1,
        max_length=200,
    )


class GalleryImagesRequest(BaseModel):
    tags: list[GalleryFilterRequest] = Field(
        default_factory=list,
        max_length=20,
    )


@router.get("/charts/resumo")
async def get_charts_resumo(
    database: DatabaseDependency,
    region_type: RegionTypeQuery = "biome",
    region_value: RegionValueQuery = "CERRADO",
) -> dict[str, Any]:
    try:
        queries = resumo(
            region_type=region_type,
            region_value=region_value,
        )
    except ValueError as exception:
        raise HTTPException(
            status_code=422,
            detail=str(exception),
        ) from exception

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get(
    "/example/largest",
)
async def get_example_largest(
    database: DatabaseDependency,
    amount: Annotated[
        int,
        Query(
            ge=1,
            le=100,
        ),
    ] = 10,
    filter_column: Annotated[
        str | None,
        Query(
            alias="filterColumn",
        ),
    ] = None,
    filter_value: Annotated[
        str | None,
        Query(
            alias="filterValue",
        ),
    ] = None,
) -> dict[str, Any]:
    try:
        queries = largest(
            amount=amount,
            filter_column=filter_column,
            filter_value=filter_value,
        )
    except ValueError as exception:
        raise HTTPException(
            status_code=422,
            detail=str(exception),
        ) from exception

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get(
    "/gallery/tags",
)
async def get_gallery_tags(
    database: DatabaseDependency,
) -> dict[str, Any]:
    return await run_queries(
        database=database,
        queries=tags(),
    )


@router.post(
    "/gallery/images",
)
async def get_gallery_images(
    request: GalleryImagesRequest,
    database: DatabaseDependency,
) -> dict[str, Any]:
    tag_rows = await database.fetch(
        "lapig",
        """
        SELECT DISTINCT
            col
        FROM galeria_tags
        WHERE col IS NOT NULL
        """,
    )

    allowed_columns = {str(row["col"]).strip() for row in tag_rows if row.get("col")}

    filters = [
        GalleryFilter(
            column=item.column,
            tag=item.tag,
        )
        for item in request.tags
    ]

    try:
        queries = images(
            filters=filters,
            allowed_columns=(allowed_columns),
        )
    except ValueError as exception:
        raise HTTPException(
            status_code=422,
            detail=str(exception),
        ) from exception

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/map/extent")
async def get_map_extent(
    database: DatabaseDependency,
    region_type: Annotated[
        str,
        Query(
            alias="type",
            min_length=1,
            max_length=50,
        ),
    ] = "biome",
    key: Annotated[
        str,
        Query(
            min_length=1,
            max_length=200,
        ),
    ] = "CERRADO",
) -> dict[str, Any]:
    queries = extent(
        region_type=region_type,
        key=key,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/map/search")
async def get_map_search(
    database: DatabaseDependency,
    key: SearchKeyQuery,
) -> dict[str, Any]:
    queries = search(
        key=key,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/map/searchregion")
async def get_map_search_region(
    database: DatabaseDependency,
    key: SearchKeyQuery,
    region_type: Annotated[
        str,
        Query(
            alias="type",
            min_length=1,
            max_length=50,
        ),
    ],
) -> dict[str, Any]:
    queries = searchregion(
        key=key,
        region_type=region_type,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/map/cdgeocmu")
async def get_map_cdgeocmu(
    database: DatabaseDependency,
    key: Annotated[
        str,
        Query(
            min_length=7,
            max_length=7,
            pattern=r"^\d{7}$",
        ),
    ],
) -> dict[str, Any]:
    queries = cdgeocmu(
        key=key,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/map/cars")
async def get_map_cars(
    database: DatabaseDependency,
    key: SearchKeyQuery,
) -> dict[str, Any]:
    queries = cars(
        key=key,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/map/ucs")
async def get_map_ucs(
    database: DatabaseDependency,
    key: SearchKeyQuery,
) -> dict[str, Any]:
    queries = ucs(
        key=key,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/upload/areainfo")
async def get_upload_area_info(
    database: DatabaseDependency,
    token: TokenQuery,
) -> dict[str, Any]:
    queries = areainfo(
        token=token,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/upload/analysisaraticum")
async def get_upload_analysis_araticum(
    database: DatabaseDependency,
    token: TokenQuery,
) -> dict[str, Any]:
    queries = analysisaraticum(
        token=token,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/upload/findgeojsonbytoken")
async def get_upload_geojson_by_token(
    database: DatabaseDependency,
    token: TokenQuery,
) -> dict[str, Any]:
    queries = findgeojsonbytoken(
        token=token,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.get("/upload/analysis")
async def get_upload_analysis(
    database: DatabaseDependency,
    token: TokenQuery,
    origin: Annotated[
        str,
        Query(
            min_length=1,
            max_length=255,
        ),
    ],
) -> dict[str, Any]:
    queries = getanalysis(
        token=token,
        origin=origin,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )


@router.post("/upload/analysis")
async def post_upload_analysis(
    request: SaveAnalysisRequest,
    database: DatabaseDependency,
) -> dict[str, Any]:
    queries = saveanalysis(
        token=request.token,
        analysis=request.analysis,
        origin=request.origin,
    )

    return await run_queries(
        database=database,
        queries=queries,
    )
