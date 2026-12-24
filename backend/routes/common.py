"""What the routes share: their transactions, and how the documentation describes refusals."""

from collections.abc import Iterator
from contextlib import contextmanager
from http import HTTPStatus
from typing import Annotated

from fastapi import Path
from sqlalchemy import Connection

from backend import config, db
from backend.fields import MAX_ID
from backend.models import FieldProblems, Problem
from backend.services.common import Writing

RecordId = Annotated[int, Path(ge=1, le=MAX_ID)]

INVALID = {
    HTTPStatus.UNPROCESSABLE_ENTITY.value: {"model": FieldProblems, "description": "Something in the request is wrong"}
}
MISSING = INVALID | {HTTPStatus.NOT_FOUND.value: {"model": Problem, "description": "The record no longer exists"}}
REFUSED = MISSING | {HTTPStatus.CONFLICT.value: {"model": Problem, "description": "It can't be done to this record"}}


@contextmanager
def reading() -> Iterator[Connection]:
    with db.reader().begin() as conn:
        yield conn


@contextmanager
def writing() -> Iterator[Writing]:
    with db.writer().begin() as conn:
        yield Writing(conn, config.now())
