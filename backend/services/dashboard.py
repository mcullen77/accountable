"""The dashboard's figures, and the counts in the sidebar."""

from collections import Counter
from datetime import date

from sqlalchemy import Connection, func, select

from backend import rules
from backend.services import deals as deal_service
from backend.services import timeline
from backend.services.pipeline import totals
from backend.tables import contacts, organizations

RECENT = 15


def get_dashboard(conn: Connection, today: date) -> dict:
    every = deal_service.list_deals(conn)
    open_deals = [deal for deal in every if rules.is_open(deal["stage"])]
    months = _won_by_month(every, today)
    waiting = timeline.follow_ups(conn)
    return {
        "months": months,
        "revenue_won_cents": sum(month["revenue_cents"] for month in months),
        "deals_won": sum(month["count"] for month in months),
        "open": totals(open_deals) | {"late_count": _late(open_deals, today)},
        "stages": [_stage(stage, open_deals, today) for stage in rules.OPEN_STAGES],
        "funnel": _funnel(every),
        "overdue": [item for item in waiting if rules.is_overdue(item["follow_up_date"], item["done"], today)],
        "upcoming": [item for item in waiting if rules.is_upcoming(item["follow_up_date"], item["done"], today)],
        "recent": timeline.recent(conn, RECENT),
    }


def _won_by_month(every: list[dict], today: date) -> list[dict]:
    revenue, count = Counter(), Counter()
    for deal in every:
        if deal["stage"] == "won":
            month = deal["close_date"].isoformat()[:7]
            revenue[month] += deal["value_cents"]
            count[month] += 1
    return [
        {"month": month, "revenue_cents": revenue[month], "count": count[month]}
        for month in rules.last_twelve_months(today)
    ]


def _funnel(every: list[dict]) -> list[dict]:
    steps = []
    for stage in rules.FUNNEL_STAGES:
        reached = [deal["value_cents"] for deal in every if rules.reached(deal["furthest_stage"], stage)]
        steps.append({"stage": stage, "count": len(reached), "value_cents": sum(reached)})
    everything = steps[0]["value_cents"]
    return [
        step | {"percent": round(100 * step["value_cents"] / everything) if everything else 0} for step in steps
    ]


def _stage(stage: str, open_deals: list[dict], today: date) -> dict:
    found = [deal for deal in open_deals if deal["stage"] == stage]
    return {"stage": stage, **totals(found), "late_count": _late(found, today)}


def _late(found: list[dict], today: date) -> int:
    return sum(rules.is_late(deal["stage"], deal["close_date"], today) for deal in found)


def get_counts(conn: Connection, today: date) -> dict:
    waiting = timeline.follow_ups(conn)
    return {
        "overdue_follow_ups": sum(rules.is_overdue(i["follow_up_date"], i["done"], today) for i in waiting),
        "late_deals": _late(deal_service.list_deals(conn), today),
        "deals": deal_service.count_deals(conn),
        "organizations": conn.scalar(select(func.count()).select_from(organizations)),
        "contacts": conn.scalar(select(func.count()).select_from(contacts)),
    }
