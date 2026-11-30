import asyncio
from dataclasses import dataclass
from typing import Any

from app.database.client import (
    DatabaseClient,
    DatabaseName,
)


@dataclass(
    frozen=True,
    slots=True,
)
class DatabaseQuery:
    id: str
    sql: str
    source: DatabaseName = "general"
    params: tuple[Any, ...] = ()
    single_row: bool = False


async def run_queries(
    database: DatabaseClient,
    queries: list[DatabaseQuery],
) -> dict[str, Any]:
    if not queries:
        return {}

    async def execute_query(
        query: DatabaseQuery,
    ) -> tuple[str, Any]:
        if query.single_row:
            result = await database.fetchrow(
                query.source,
                query.sql,
                *query.params,
            )
        else:
            result = await database.fetch(
                query.source,
                query.sql,
                *query.params,
            )

        return query.id, result

    results = await asyncio.gather(
        *(execute_query(query) for query in queries)
    )

    return dict(results)
