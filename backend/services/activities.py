"""Logging and changing activities. Stage-change entries can't be changed."""

from datetime import datetime

from sqlalchemy import Connection, delete, insert, select, update

from backend.errors import Conflict, FieldError
from backend.services import timeline
from backend.services.common import exists, one
from backend.tables import activities, contacts, deals


def get_activity(conn: Connection, activity_id: int) -> dict:
    return one(conn, timeline.query().where(activities.c.id == activity_id), "activity")


def create_activity(conn: Connection, data: dict, now: datetime) -> dict:
    contact_id, deal_id = data["contact_id"], data["deal_id"]
    if (contact_id is None) == (deal_id is None):
        raise FieldError("contact_id", "Choose either a contact or a deal")
    if contact_id is not None and not exists(conn, contacts, contact_id):
        raise FieldError("contact_id", "That contact no longer exists")
    if deal_id is not None and not exists(conn, deals, deal_id):
        raise FieldError("deal_id", "That deal no longer exists")
    _check_dates(data, now)
    values = _tidy(data) | {"occurred_at": data["occurred_at"] or now}
    result = conn.execute(insert(activities).values(**values, created_at=now, updated_at=now))
    return get_activity(conn, result.inserted_primary_key[0])


def update_activity(conn: Connection, activity_id: int, data: dict, now: datetime) -> dict:
    before = _logged(conn, activity_id)
    _check_dates(data, now, before)
    values = _tidy(data) | {"occurred_at": data["occurred_at"] or before["occurred_at"], "updated_at": now}
    conn.execute(update(activities).where(activities.c.id == activity_id).values(values))
    return get_activity(conn, activity_id)


def set_done(conn: Connection, activity_id: int, done: bool, now: datetime) -> dict:
    if _logged(conn, activity_id)["follow_up_date"] is None:
        raise Conflict("This activity has no follow-up date.")
    conn.execute(update(activities).where(activities.c.id == activity_id).values(done=done, updated_at=now))
    return get_activity(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    _logged(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def _logged(conn: Connection, activity_id: int) -> dict:
    activity = one(conn, select(activities).where(activities.c.id == activity_id), "activity")
    if activity["kind"] == "stage_change":
        raise Conflict("Stage changes are a record of what happened, so they can't be changed or deleted.")
    return activity


def _check_dates(data: dict, now: datetime, before: dict | None = None) -> None:
    """Check the dates that are new or changed. A saved follow-up can be overdue by now."""
    occurred_at, follow_up_date = data["occurred_at"], data["follow_up_date"]
    if occurred_at and occurred_at > now and not (before and occurred_at == before["occurred_at"]):
        raise FieldError("occurred_at", "Choose now or earlier. For something still to do, add a follow-up date")
    if follow_up_date and follow_up_date < now.date() and not (before and follow_up_date == before["follow_up_date"]):
        raise FieldError("follow_up_date", "Choose today or later")


def _tidy(data: dict) -> dict:
    """Only a follow-up can be done."""
    return data | {"done": data["done"] and data["follow_up_date"] is not None}
