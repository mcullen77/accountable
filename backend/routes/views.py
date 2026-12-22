"""Read-only routes that combine several kinds of record."""

from fastapi import APIRouter

from backend import config, db, rules
from backend.models import Dashboard, Meta, Pipeline, SearchResults
from backend.services import dashboard, pipeline, search

router = APIRouter(prefix="/api", tags=["views"])


@router.get("/meta", response_model=Meta)
def get_meta():
    today = config.today()
    with db.reader().begin() as conn:
        return {"today": today, "stages": rules.STAGES, "counts": dashboard.get_counts(conn, today)}


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard():
    with db.reader().begin() as conn:
        return dashboard.get_dashboard(conn, config.today())


@router.get("/pipeline", response_model=Pipeline)
def get_pipeline():
    with db.reader().begin() as conn:
        return pipeline.get_pipeline(conn, config.today())


@router.get("/search", response_model=SearchResults)
def get_search(q: str = ""):
    with db.reader().begin() as conn:
        return search.search(conn, q)
