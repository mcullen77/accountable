"""How each error becomes a response. Every one has a detail, and wrong input also has a message for each field."""

from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend.errors import Conflict, FieldError, NotFound


def register(app: FastAPI) -> None:
    app.add_exception_handler(NotFound, _not_found)
    app.add_exception_handler(Conflict, _conflict)
    app.add_exception_handler(FieldError, _field_error)
    app.add_exception_handler(RequestValidationError, _invalid_request)


def _not_found(_request: Request, error: NotFound) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.NOT_FOUND)


def _conflict(_request: Request, error: Conflict) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.CONFLICT)


def _field_error(_request: Request, error: FieldError) -> JSONResponse:
    return _wrong_fields({error.field: error.message})


def _invalid_request(_request: Request, error: RequestValidationError) -> JSONResponse:
    errors: dict[str, str] = {}
    for item in error.errors():
        errors.setdefault(str(item["loc"][-1]), item["msg"])
    return _wrong_fields(errors)


def _wrong_fields(errors: dict[str, str]) -> JSONResponse:
    problems = {"detail": "Some of the details need changing.", "errors": errors}
    return JSONResponse(problems, status_code=HTTPStatus.UNPROCESSABLE_ENTITY)
