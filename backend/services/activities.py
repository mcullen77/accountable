"""Logging and changing activities. Stage-change entries can't be changed."""

from datetime import datetime

from sqlalchemy import Connection, delete, insert, select, update

from backend.errors import Conflict, FieldError
from backend.services import timeline
from backend.services.common import Edit, Writing, exists, first, found
from backend.tables import activities, contacts, deals


def get_activity(conn: Connection, activity_id: int) -> dict:
    return found(first(conn, timeline.query().where(activities.c.id == activity_id)), "activity")


def create_activity(work: Writing, data: dict) -> dict:
    _check_owner(work.conn, data)
    _check_dates(data, work.now)
    values = _tidy(data) | {"occurred_at": data["occurred_at"] or work.now}
    result = work.conn.execute(insert(activities).values(**values, created_at=work.now, updated_at=work.now))
    return get_activity(work.conn, result.inserted_primary_key[0])


def update_activity(work: Writing, edit: Edit) -> dict:
    before = _logged(work.conn, edit.record_id)
    _check_dates(_changed_dates(edit.data, before), work.now)
    values = _tidy(edit.data) | {"occurred_at": edit.data["occurred_at"] or before["occurred_at"]}
    return _save(work, Edit(edit.record_id, values))


def set_done(work: Writing, edit: Edit) -> dict:
    if _logged(work.conn, edit.record_id)["follow_up_date"] is None:
        raise Conflict("This activity has no follow-up date.")
    return _save(work, edit)


def delete_activity(conn: Connection, activity_id: int) -> None:
    _logged(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def _save(work: Writing, edit: Edit) -> dict:
    change = update(activities).where(activities.c.id == edit.record_id)
    work.conn.execute(change.values(**edit.data, updated_at=work.now))
    return get_activity(work.conn, edit.record_id)


def _logged(conn: Connection, activity_id: int) -> dict:
    activity = found(first(conn, select(activities).where(activities.c.id == activity_id)), "activity")
    if activity["kind"] == "stage_change":
        raise Conflict("Stage changes are a record of what happened, so they can't be changed or deleted.")
    return activity


def _check_owner(conn: Connection, data: dict) -> None:
    contact_id, deal_id = data["contact_id"], data["deal_id"]
    if (contact_id is None) == (deal_id is None):
        raise FieldError("contact_id", "Choose either a contact or a deal")
    if contact_id is not None and not exists(conn, contacts.c.id == contact_id):
        raise FieldError("contact_id", "That contact no longer exists")
    if deal_id is not None and not exists(conn, deals.c.id == deal_id):
        raise FieldError("deal_id", "That deal no longer exists")


def _changed_dates(data: dict, before: dict) -> dict:
    """A saved date is left alone, because a saved follow-up can be overdue by now."""
    return {name: None if data[name] == before[name] else data[name] for name in ("occurred_at", "follow_up_date")}


def _check_dates(dates: dict, now: datetime) -> None:
    occurred_at, follow_up_date = dates["occurred_at"], dates["follow_up_date"]
    if occurred_at and occurred_at > now:
        raise FieldError("occurred_at", "Choose now or earlier. For something still to do, add a follow-up date")
    if follow_up_date and follow_up_date < now.date():
        raise FieldError("follow_up_date", "Choose today or later")


def _tidy(data: dict) -> dict:
    """Only a follow-up can be done."""
    return data | {"done": data["done"] and data["follow_up_date"] is not None}
