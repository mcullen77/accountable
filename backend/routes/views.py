"""Read-only routes that combine several kinds of record."""

from fastapi import APIRouter

from backend import config
from backend.models import Dashboard, Meta, Pipeline, SearchResults
from backend.routes.common import INVALID, reading
from backend.services import dashboard, pipeline, search

router = APIRouter(prefix="/api", tags=["views"])


@router.get("/meta", response_model=Meta)
def get_meta():
    """Today's date, the stages, and the counts in the sidebar."""
    with reading() as conn:
        return dashboard.get_meta(conn, config.today())


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard():
    """Every figure on the dashboard."""
    with reading() as conn:
        return dashboard.get_dashboard(conn, config.today())


@router.get("/pipeline", response_model=Pipeline)
def get_pipeline():
    """The board's columns and cards in order, with their totals."""
    with reading() as conn:
        return pipeline.get_pipeline(conn, config.today())


@router.get("/search", response_model=SearchResults, responses=INVALID)
def get_search(q: str = ""):
    """Up to 5 of each kind of record whose name contains the text."""
    with reading() as conn:
        return search.search(conn, q)
