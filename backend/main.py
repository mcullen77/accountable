"""The app: puts together its routes, its error responses and its documentation."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend import api_docs, config, db, error_responses
from backend.routes import activities, contacts, deals, organizations, views


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.create_if_missing(config.database_path())
    yield


# FastAPI's own /docs and /redoc load their scripts from the internet, so api_docs.py has a page that doesn't
app = FastAPI(
    title="Accountable",
    description=api_docs.DESCRIPTION,
    openapi_tags=api_docs.TAGS,
    openapi_url=api_docs.OPENAPI_URL,
    docs_url=None,
    redoc_url=None,
    lifespan=lifespan,
)
# There is no sign-in, so refuse other host names: a website could point its own at this computer to read the data
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
error_responses.register(app)
for routes in (organizations, contacts, deals, activities, views, api_docs):
    app.include_router(routes.router)
