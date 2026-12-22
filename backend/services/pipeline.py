from datetime import date

from sqlalchemy import Connection

from backend import rules
from backend.services import deals as deal_service
from backend.services.common import many
from backend.tables import deals


def totals(found: list[dict]) -> dict:
    return {
        "count": len(found),
        "value_cents": sum(deal["value_cents"] for deal in found),
        "expected_cents": sum(deal["expected_cents"] for deal in found),
    }


def get_pipeline(conn: Connection, today: date) -> dict:
    """The board: open deals, and those closed in the last 90 days, each column in order."""
    rows = many(conn, deal_service.query().order_by(deals.c.position, deals.c.id))
    shown = [
        deal_service.with_expected(deal) for deal in rows if rules.on_board(deal["stage"], deal["close_date"], today)
    ]
    columns = []
    for stage in rules.STAGE_IDS:
        column = [deal for deal in shown if deal["stage"] == stage]
        columns.append({"stage": stage, **totals(column), "deals": column})
    return {"columns": columns, "totals": totals([deal for deal in shown if rules.is_open(deal["stage"])])}
