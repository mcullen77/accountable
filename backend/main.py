"""The app: registers the routes and turns errors into responses."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend import config, db
from backend.errors import Conflict, FieldError, NotFound
from backend.routes import activities, contacts, deals, organizations, views


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.create_if_missing(config.database_path())
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
for routes in (organizations, contacts, deals, activities, views):
    app.include_router(routes.router)


def _field_errors(errors: dict[str, str]) -> JSONResponse:
    return JSONResponse({"detail": "Some of the details need changing.", "errors": errors}, status_code=422)


@app.exception_handler(NotFound)
def not_found(_request: Request, error: NotFound):
    return JSONResponse({"detail": str(error)}, status_code=404)


@app.exception_handler(Conflict)
def conflict(_request: Request, error: Conflict):
    return JSONResponse({"detail": str(error)}, status_code=409)


@app.exception_handler(FieldError)
def field_error(_request: Request, error: FieldError):
    return _field_errors({error.field: error.message})


@app.exception_handler(RequestValidationError)
def invalid_request(_request: Request, error: RequestValidationError):
    errors: dict[str, str] = {}
    for item in error.errors():
        errors.setdefault(str(item["loc"][-1]), item["msg"])
    return _field_errors(errors)
