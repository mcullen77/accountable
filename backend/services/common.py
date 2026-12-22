"""Small helpers shared by the services."""

from sqlalchemy import Connection, Select, Table, select

from backend.errors import NotFound


def one(conn: Connection, query: Select, what: str) -> dict:
    row = conn.execute(query).mappings().first()
    if row is None:
        raise NotFound(f"That {what} no longer exists.")
    return dict(row)


def many(conn: Connection, query: Select) -> list[dict]:
    return [dict(row) for row in conn.execute(query).mappings()]


def exists(conn: Connection, table: Table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None
