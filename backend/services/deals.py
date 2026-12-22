"""Deals, and move_deal: the only code that changes a stage."""

from datetime import date, datetime

from sqlalchemy import Connection, Select, delete, func, insert, select, update

from backend import rules
from backend.errors import FieldError
from backend.services.common import exists, many, one
from backend.tables import activities, contacts, deals, organizations


def query() -> Select:
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("main_contact_name"),
    ).select_from(deals.outerjoin(organizations).outerjoin(contacts, deals.c.main_contact_id == contacts.c.id))


def with_expected(deal: dict) -> dict:
    return deal | {"expected_cents": rules.expected_cents(deal["value_cents"], deal["probability"])}


def list_deals(conn: Connection, *conditions) -> list[dict]:
    found = many(conn, query().where(*conditions).order_by(deals.c.close_date, deals.c.id))
    return [with_expected(deal) for deal in found]


def get_deal(conn: Connection, deal_id: int) -> dict:
    deal = with_expected(one(conn, query().where(deals.c.id == deal_id), "deal"))
    return deal | {"lost_reason": _lost_reason(conn, deal)}


def _lost_reason(conn: Connection, deal: dict) -> str | None:
    """The reason given the last time the deal was lost, while it is lost."""
    if deal["stage"] != "lost":
        return None
    return conn.scalar(
        select(activities.c.lost_reason)
        .where(activities.c.deal_id == deal["id"], activities.c.to_stage == "lost")
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(1)
    )


def create_deal(conn: Connection, data: dict, now: datetime) -> dict:
    stage = data["stage"]
    _check_links(conn, data["organization_id"], data["main_contact_id"])
    probability = data["probability"]
    close_date = data["close_date"] or _default_close_date(stage, now.date())
    _check_close_date(stage, close_date, now.date())
    values = {
        "name": data["name"],
        "organization_id": data["organization_id"],
        "main_contact_id": data["main_contact_id"],
        "stage": stage,
        "value_cents": data["value_cents"],
        "probability": rules.usual_probability(stage) if probability is None else probability,
        "close_date": close_date,
        "position": 0,
        "furthest_stage": rules.furthest_on_create(stage),
        "created_at": now,
        "updated_at": now,
    }
    column = _column(conn, stage)
    deal_id = conn.execute(insert(deals).values(values)).inserted_primary_key[0]
    _renumber(conn, [deal_id, *column])
    if stage == "won":
        _make_customer(conn, data["main_contact_id"], now)
    return get_deal(conn, deal_id)


def update_deal(conn: Connection, deal_id: int, data: dict, now: datetime) -> dict:
    """Save the edit form. Values typed in the same save as a stage change win over the stage's defaults."""
    before = one(conn, select(deals).where(deals.c.id == deal_id), "deal")
    organization_id, main_contact_id = data["organization_id"], data["main_contact_id"]
    if organization_id != before["organization_id"] and main_contact_id == before["main_contact_id"]:
        main_contact_id = None
    _check_links(conn, organization_id, main_contact_id)

    stage_changes = data["stage"] != before["stage"]
    if data["close_date"] is None and not stage_changes:
        raise FieldError("close_date", "Choose a close date")
    # A saved date is left alone, so a late deal can be edited or reopened. One that closes now is always checked.
    closes_now = stage_changes and not rules.is_open(data["stage"])
    if data["close_date"] and (closes_now or data["close_date"] != before["close_date"]):
        _check_close_date(data["stage"], data["close_date"], now.date())

    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            name=data["name"],
            organization_id=organization_id,
            main_contact_id=main_contact_id,
            value_cents=data["value_cents"],
            updated_at=now,
        )
    )
    if stage_changes:
        move_deal(conn, deal_id, data["stage"], now, at_top=True, lost_reason=data["lost_reason"])
    typed = {key: data[key] for key in ("probability", "close_date") if data[key] is not None}
    if typed:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(typed))
    return get_deal(conn, deal_id)


def move_deal(
    conn: Connection,
    deal_id: int,
    to_stage: str,
    now: datetime,
    *,
    before_deal_id: int | None = None,
    at_top: bool = False,
    lost_reason: str | None = None,
) -> dict:
    """Place a deal in a column: above before_deal_id, at the top, or otherwise at the bottom.

    Changing the stage also records the change and applies the new stage's rules.
    """
    deal = one(conn, select(deals).where(deals.c.id == deal_id), "deal")
    column = [other for other in _column(conn, to_stage) if other != deal_id]
    if at_top:
        place = 0
    elif before_deal_id is None:
        place = len(column)
    elif before_deal_id in column:
        place = column.index(before_deal_id)
    else:
        raise FieldError("before_deal_id", "That deal is no longer in this column")

    if to_stage != deal["stage"]:
        _change_stage(conn, deal, to_stage, now, lost_reason)
        _renumber(conn, _column(conn, deal["stage"]))
    _renumber(conn, [*column[:place], deal_id, *column[place:]])
    return get_deal(conn, deal_id)


def _change_stage(conn: Connection, deal: dict, to_stage: str, now: datetime, lost_reason: str | None) -> None:
    conn.execute(
        insert(activities).values(
            kind="stage_change",
            deal_id=deal["id"],
            occurred_at=now,
            done=False,
            from_stage=deal["stage"],
            to_stage=to_stage,
            lost_reason=lost_reason if to_stage == "lost" else None,
            created_at=now,
            updated_at=now,
        )
    )
    values = {
        "stage": to_stage,
        "probability": rules.usual_probability(to_stage),
        "furthest_stage": rules.furthest_after_move(deal["furthest_stage"], to_stage),
        "updated_at": now,
    }
    if not rules.is_open(to_stage):
        values["close_date"] = now.date()
    conn.execute(update(deals).where(deals.c.id == deal["id"]).values(values))
    if to_stage == "won":
        _make_customer(conn, deal["main_contact_id"], now)


def delete_impact(conn: Connection, deal_id: int) -> dict:
    one(conn, select(deals.c.id).where(deals.c.id == deal_id), "deal")
    kinds = conn.scalars(select(activities.c.kind).where(activities.c.deal_id == deal_id)).all()
    changes = kinds.count("stage_change")
    return {"activities": len(kinds) - changes, "stage_changes": changes}


def delete_deal(conn: Connection, deal_id: int) -> None:
    """Delete a deal. The database deletes its activities with it."""
    one(conn, select(deals.c.id).where(deals.c.id == deal_id), "deal")
    conn.execute(delete(deals).where(deals.c.id == deal_id))


def clear_main_contact(conn: Connection, contact_id: int) -> None:
    conn.execute(update(deals).where(deals.c.main_contact_id == contact_id).values(main_contact_id=None))


def clear_main_contacts_at(conn: Connection, organization_id: int) -> None:
    conn.execute(update(deals).where(deals.c.organization_id == organization_id).values(main_contact_id=None))


def _default_close_date(stage: str, today: date) -> date:
    if rules.is_open(stage):
        raise FieldError("close_date", "Choose a close date")
    return today


def _check_close_date(stage: str, close_date: date, today: date) -> None:
    """An open deal's date is when it should close, and a Won or Lost deal's is when it did."""
    if rules.is_open(stage) and close_date < today:
        raise FieldError("close_date", "Choose today or later while the deal is open")
    if not rules.is_open(stage) and close_date > today:
        raise FieldError("close_date", "Choose today or earlier for a deal that is won or lost")


def _check_links(conn: Connection, organization_id: int, main_contact_id: int | None) -> None:
    if not exists(conn, organizations, organization_id):
        raise FieldError("organization_id", "That organization no longer exists. Choose another")
    if main_contact_id is None:
        return
    works_at = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == main_contact_id)).first()
    if works_at is None or works_at.organization_id != organization_id:
        raise FieldError("main_contact_id", "Choose a contact who belongs to this organization")


def _make_customer(conn: Connection, contact_id: int | None, now: datetime) -> None:
    if contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id, contacts.c.status != "customer")
            .values(status="customer", updated_at=now)
        )


def _column(conn: Connection, stage: str) -> list[int]:
    """Every deal in the stage in order, including Won and Lost deals too old for the board."""
    return list(conn.scalars(select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)))


def _renumber(conn: Connection, column: list[int]) -> None:
    current = dict(conn.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(column))).all())
    for position, deal_id in enumerate(column):
        if current[deal_id] != position:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def count_deals(conn: Connection) -> int:
    return conn.scalar(select(func.count()).select_from(deals))
