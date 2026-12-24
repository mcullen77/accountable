"""Deals, and move_deal: the only code that changes a stage."""

from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import Connection, Select, delete, func, insert, select, update

from backend import rules
from backend.errors import FieldError
from backend.services.common import Edit, Writing, exists, first, found, insert_one, many
from backend.tables import activities, contacts, deals, organizations

# Saved just as they are typed. The rest of the form depends on the stage.
FORM_FIELDS = ("name", "organization_id", "main_contact_id", "value_cents")


@dataclass(frozen=True)
class Move:
    """Where to put a deal: above before_deal_id, at the top, or otherwise at the bottom."""

    deal_id: int
    to_stage: str
    before_deal_id: int | None = None
    at_top: bool = False
    lost_reason: str | None = None


@dataclass(frozen=True)
class StageChange:
    deal: dict
    to_stage: str
    lost_reason: str | None


def query() -> Select:
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("main_contact_name"),
    ).select_from(deals.outerjoin(organizations).outerjoin(contacts, deals.c.main_contact_id == contacts.c.id))


def with_expected(deal: dict) -> dict:
    return deal | {"expected_cents": rules.expected_cents(deal["value_cents"], deal["probability"])}


def closing(deal: dict) -> rules.Closing:
    """The parts of a deal that the rules about dates need."""
    return {"stage": deal["stage"], "close_date": deal["close_date"]}


def list_deals(conn: Connection, *conditions) -> list[dict]:
    rows = many(conn, query().where(*conditions).order_by(deals.c.close_date, deals.c.id))
    return [with_expected(deal) for deal in rows]


def get_deal(conn: Connection, deal_id: int) -> dict:
    deal = with_expected(found(first(conn, query().where(deals.c.id == deal_id)), "deal"))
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


def create_deal(work: Writing, data: dict) -> dict:
    """Add a deal at the top of its stage."""
    _check_links(work.conn, data)
    values = _new_deal(data, work.now)
    column = _column(work.conn, data["stage"])
    deal_id = insert_one(work.conn, insert(deals).values(values))
    _renumber(work.conn, [deal_id, *column])
    if data["stage"] == "won":
        _make_customer(work, data["main_contact_id"])
    return get_deal(work.conn, deal_id)


def _new_deal(data: dict, now: datetime) -> dict:
    """The form's values, with the stage's defaults for those left out."""
    stage, probability = data["stage"], data["probability"]
    close_date = data["close_date"] or _default_close_date(stage, now.date())
    _check_close_date({"stage": stage, "close_date": close_date}, now.date())
    return {name: data[name] for name in (*FORM_FIELDS, "stage")} | {
        "probability": rules.usual_probability(stage) if probability is None else probability,
        "close_date": close_date,
        "position": 0,
        "furthest_stage": rules.furthest_on_create(stage),
        "created_at": now,
        "updated_at": now,
    }


def update_deal(work: Writing, edit: Edit) -> dict:
    """Save the edit form. Values typed in the same save as a stage change win over the stage's defaults."""
    before = _saved(work.conn, edit.record_id)
    data: dict = edit.data | {"main_contact_id": _main_contact_after(edit.data, before)}
    _check_links(work.conn, data)
    if _close_date_needs_check(data, before):
        _check_close_date(closing(data), work.now.date())

    _set(work.conn, Edit(edit.record_id, {name: data[name] for name in FORM_FIELDS} | {"updated_at": work.now}))
    if data["stage"] != before["stage"]:
        move_deal(work, Move(edit.record_id, data["stage"], at_top=True, lost_reason=data["lost_reason"]))
    typed = {name: data[name] for name in ("probability", "close_date") if data[name] is not None}
    if typed:
        _set(work.conn, Edit(edit.record_id, typed))
    return get_deal(work.conn, edit.record_id)


def _set(conn: Connection, edit: Edit) -> None:
    conn.execute(update(deals).where(deals.c.id == edit.record_id).values(edit.data))


def move_deal(work: Writing, move: Move) -> dict:
    """Place a deal in a column. Changing the stage also records the change and applies the new stage's rules."""
    deal = _saved(work.conn, move.deal_id)
    column = [other for other in _column(work.conn, move.to_stage) if other != move.deal_id]
    place = _place_in(column, move)
    if move.to_stage != deal["stage"]:
        _change_stage(work, StageChange(deal, move.to_stage, move.lost_reason))
        _renumber(work.conn, _column(work.conn, deal["stage"]))
    _renumber(work.conn, [*column[:place], move.deal_id, *column[place:]])
    return get_deal(work.conn, move.deal_id)


def _place_in(column: list[int], move: Move) -> int:
    if move.at_top:
        return 0
    if move.before_deal_id is None:
        return len(column)
    if move.before_deal_id not in column:
        raise FieldError("before_deal_id", "That deal is no longer in this column")
    return column.index(move.before_deal_id)


def _change_stage(work: Writing, change: StageChange) -> None:
    deal, to_stage = change.deal, change.to_stage
    _record_change(work, change)
    values = {
        "stage": to_stage,
        "probability": rules.usual_probability(to_stage),
        "furthest_stage": rules.furthest_after_move(deal["furthest_stage"], to_stage),
        "updated_at": work.now,
    }
    if not rules.is_open(to_stage):
        values["close_date"] = work.now.date()
    _set(work.conn, Edit(deal["id"], values))
    if to_stage == "won":
        _make_customer(work, deal["main_contact_id"])


def _record_change(work: Writing, change: StageChange) -> None:
    work.conn.execute(
        insert(activities).values(
            kind="stage_change",
            deal_id=change.deal["id"],
            occurred_at=work.now,
            done=False,
            from_stage=change.deal["stage"],
            to_stage=change.to_stage,
            lost_reason=change.lost_reason if change.to_stage == "lost" else None,
            created_at=work.now,
            updated_at=work.now,
        )
    )


def delete_impact(conn: Connection, deal_id: int) -> dict:
    _saved(conn, deal_id)
    kinds = conn.scalars(select(activities.c.kind).where(activities.c.deal_id == deal_id)).all()
    changes = kinds.count("stage_change")
    return {"activities": len(kinds) - changes, "stage_changes": changes}


def delete_deal(conn: Connection, deal_id: int) -> None:
    """Delete a deal. The database deletes its activities with it."""
    _saved(conn, deal_id)
    conn.execute(delete(deals).where(deals.c.id == deal_id))


def clear_main_contact(conn: Connection, contact_id: int) -> None:
    conn.execute(update(deals).where(deals.c.main_contact_id == contact_id).values(main_contact_id=None))


def clear_main_contacts_at(conn: Connection, organization_id: int) -> None:
    conn.execute(update(deals).where(deals.c.organization_id == organization_id).values(main_contact_id=None))


def _saved(conn: Connection, deal_id: int) -> dict:
    return found(first(conn, select(deals).where(deals.c.id == deal_id)), "deal")


def _main_contact_after(data: dict, before: dict) -> int | None:
    """Moving a deal to another organization clears its old main contact."""
    moves = data["organization_id"] != before["organization_id"]
    same_contact = data["main_contact_id"] == before["main_contact_id"]
    return None if moves and same_contact else data["main_contact_id"]


def _close_date_needs_check(data: dict, before: dict) -> bool:
    """A saved date is left alone, so a late deal can be edited or reopened. One that closes now is always checked."""
    stage_changes = data["stage"] != before["stage"]
    if data["close_date"] is None:
        if not stage_changes:
            raise FieldError("close_date", "Choose a close date")
        return False
    closes_now = stage_changes and not rules.is_open(data["stage"])
    return closes_now or data["close_date"] != before["close_date"]


def _default_close_date(stage: str, today: date) -> date:
    if rules.is_open(stage):
        raise FieldError("close_date", "Choose a close date")
    return today


def _check_close_date(deal: rules.Closing, today: date) -> None:
    """An open deal's date is when it should close, and a Won or Lost deal's is when it did."""
    is_open = rules.is_open(deal["stage"])
    if is_open and deal["close_date"] < today:
        raise FieldError("close_date", "Choose today or later while the deal is open")
    if not is_open and deal["close_date"] > today:
        raise FieldError("close_date", "Choose today or earlier for a deal that is won or lost")


def _check_links(conn: Connection, data: dict) -> None:
    organization_id, main_contact_id = data["organization_id"], data["main_contact_id"]
    if not exists(conn, organizations.c.id == organization_id):
        raise FieldError("organization_id", "That organization no longer exists. Choose another")
    if main_contact_id is None:
        return
    works_there = (contacts.c.id == main_contact_id) & (contacts.c.organization_id == organization_id)
    if not exists(conn, works_there):
        raise FieldError("main_contact_id", "Choose a contact who belongs to this organization")


def _make_customer(work: Writing, contact_id: int | None) -> None:
    if contact_id is not None:
        work.conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id, contacts.c.status != "customer")
            .values(status="customer", updated_at=work.now)
        )


def _column(conn: Connection, stage: str) -> list[int]:
    """Every deal in the stage in order, including Won and Lost deals too old for the board."""
    return list(conn.scalars(select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)))


def _renumber(conn: Connection, column: list[int]) -> None:
    current = dict(conn.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(column))).all())
    for position, deal_id in enumerate(column):
        if current[deal_id] != position:
            _set(conn, Edit(deal_id, {"position": position}))


def count_deals(conn: Connection) -> int:
    return conn.execute(select(func.count()).select_from(deals)).scalar_one()
