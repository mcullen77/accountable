"""Small helpers shared by the services."""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import ColumnElement, Connection, Insert, Select, select
from sqlalchemy import exists as any_row

from backend.errors import NotFound


@dataclass(frozen=True)
class Writing:
    """A transaction that changes data, and the time the change is made."""

    conn: Connection
    now: datetime


@dataclass(frozen=True)
class Edit:
    """New values for a saved record."""

    record_id: int
    data: dict


def first(conn: Connection, query: Select) -> dict | None:
    row = conn.execute(query).mappings().first()
    return None if row is None else dict(row)


def found(record: dict | None, what: str) -> dict:
    """The record, or the error for one that has gone."""
    if record is None:
        raise NotFound(f"That {what} no longer exists.")
    return record


def many(conn: Connection, query: Select) -> list[dict]:
    return [dict(row) for row in conn.execute(query).mappings()]


def insert_one(conn: Connection, added: Insert) -> int:
    """Add a record and answer its id."""
    return conn.execute(added.returning(added.table.c.id)).scalar_one()


def exists(conn: Connection, condition: ColumnElement[bool]) -> bool:
    return bool(conn.scalar(select(any_row().where(condition))))
