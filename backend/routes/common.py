"""What the routes share: their transactions, and how the documentation describes refusals."""

from collections.abc import Generator
from contextlib import contextmanager
from http import HTTPStatus
from typing import Annotated, Any

from fastapi import Path
from sqlalchemy import Connection

from backend import config, db
from backend.fields import MAX_ID
from backend.models import FieldProblems, Problem
from backend.services.common import Writing

RecordId = Annotated[int, Path(ge=1, le=MAX_ID)]
# As FastAPI types them
Responses = dict[int | str, dict[str, Any]]

INVALID: Responses = {
    HTTPStatus.UNPROCESSABLE_ENTITY.value: {"model": FieldProblems, "description": "Something in the request is wrong"}
}
MISSING: Responses = INVALID | {
    HTTPStatus.NOT_FOUND.value: {"model": Problem, "description": "The record no longer exists"}
}
REFUSED: Responses = MISSING | {
    HTTPStatus.CONFLICT.value: {"model": Problem, "description": "It can't be done to this record"}
}


@contextmanager
def reading() -> Generator[Connection]:
    with db.reader().begin() as conn:
        yield conn


@contextmanager
def writing() -> Generator[Writing]:
    with db.writer().begin() as conn:
        yield Writing(conn, config.now())
