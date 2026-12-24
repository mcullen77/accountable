"""The dashboard's figures, and what every screen needs, such as the counts in the sidebar."""

from collections import Counter
from datetime import date

from sqlalchemy import Connection, func, select

from backend import rules
from backend.services import deals as deal_service
from backend.services import timeline
from backend.services.pipeline import totals
from backend.tables import contacts, organizations

RECENT = 15
MONTH_LENGTH = len("YYYY-MM")


def get_dashboard(conn: Connection, today: date) -> dict:
    every = deal_service.list_deals(conn)
    open_deals = [deal for deal in every if rules.is_open(deal["stage"])]
    months = _won_by_month(every, today)
    waiting = timeline.follow_ups(conn)
    return {
        "months": months,
        "revenue_won_cents": sum(month["revenue_cents"] for month in months),
        "deals_won": sum(month["count"] for month in months),
        "open": _open_totals(open_deals, today),
        "stages": _open_stages(open_deals, today),
        "funnel": _funnel(every),
        "overdue": [item for item in waiting if rules.is_overdue(timeline.follow_up(item), today)],
        "upcoming": [item for item in waiting if rules.is_upcoming(timeline.follow_up(item), today)],
        "recent": timeline.recent(conn, RECENT),
    }


def _open_stages(open_deals: list[dict], today: date) -> list[dict]:
    in_stage = {stage: [deal for deal in open_deals if deal["stage"] == stage] for stage in rules.OPEN_STAGES}
    return [{"stage": stage} | _open_totals(found, today) for stage, found in in_stage.items()]


def _won_by_month(every: list[dict], today: date) -> list[dict]:
    revenue, count = Counter(), Counter()
    for deal in every:
        if deal["stage"] == "won":
            month = deal["close_date"].isoformat()[:MONTH_LENGTH]
            revenue[month] += deal["value_cents"]
            count[month] += 1
    return [
        {"month": month, "revenue_cents": revenue[month], "count": count[month]}
        for month in rules.last_twelve_months(today)
    ]


def _funnel(every: list[dict]) -> list[dict]:
    steps = [_funnel_step(every, stage) for stage in rules.FUNNEL_STAGES]
    everything = steps[0]["value_cents"]
    return [step | {"percent": _percent_of(everything, step["value_cents"])} for step in steps]


def _funnel_step(every: list[dict], stage: str) -> dict:
    reached = [deal["value_cents"] for deal in every if rules.reached(deal["furthest_stage"], stage)]
    return {"stage": stage, "count": len(reached), "value_cents": sum(reached)}


def _percent_of(whole: int, part: int) -> int:
    return round(rules.FULL_PERCENT * part / whole) if whole else 0


def _open_totals(open_deals: list[dict], today: date) -> dict:
    return totals(open_deals) | {"late_count": _late_count(open_deals, today)}


def _late_count(deals: list[dict], today: date) -> int:
    return sum(rules.is_late(deal_service.closing(deal), today) for deal in deals)


def get_meta(conn: Connection, today: date) -> dict:
    """What every screen needs, whichever page is open."""
    return {"today": today, "stages": rules.STAGES, "counts": get_counts(conn, today)}


def get_counts(conn: Connection, today: date) -> dict:
    waiting = timeline.follow_ups(conn)
    return {
        "overdue_follow_ups": sum(rules.is_overdue(timeline.follow_up(item), today) for item in waiting),
        "late_deals": _late_count(deal_service.list_deals(conn), today),
        "deals": deal_service.count_deals(conn),
        "organizations": conn.scalar(select(func.count()).select_from(organizations)),
        "contacts": conn.scalar(select(func.count()).select_from(contacts)),
    }
