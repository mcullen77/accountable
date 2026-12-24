from dataclasses import dataclass

from sqlalchemy import Connection, Select, delete, func, insert, select, update

from backend.errors import FieldError
from backend.services import deals as deal_service
from backend.services.common import Edit, Writing, exists, first, found, many
from backend.tables import activities, contacts, deals, organizations


@dataclass(frozen=True)
class ContactFilter:
    """Which contacts to list. None means any."""

    status: str | None = None
    organization_id: int | None = None


EVERYONE = ContactFilter()


def _query() -> Select:
    main_deals = (
        select(func.count()).where(deals.c.main_contact_id == contacts.c.id).correlate(contacts).scalar_subquery()
    )
    return select(
        contacts, organizations.c.name.label("organization_name"), main_deals.label("main_deal_count")
    ).select_from(contacts.outerjoin(organizations))


def list_contacts(conn: Connection, wanted: ContactFilter = EVERYONE) -> list[dict]:
    query = _query().order_by(func.lower(contacts.c.name), contacts.c.id)
    if wanted.status is not None:
        query = query.where(contacts.c.status == wanted.status)
    if wanted.organization_id is not None:
        query = query.where(contacts.c.organization_id == wanted.organization_id)
    return many(conn, query)


def get_contact(conn: Connection, contact_id: int) -> dict:
    contact = _with_counts(conn, contact_id)
    return contact | {"deals": deal_service.list_deals(conn, deals.c.main_contact_id == contact_id)}


def create_contact(work: Writing, data: dict) -> dict:
    _check_organization(work.conn, data["organization_id"])
    result = work.conn.execute(insert(contacts).values(**data, created_at=work.now, updated_at=work.now))
    return get_contact(work.conn, result.inserted_primary_key[0])


def update_contact(work: Writing, edit: Edit) -> dict:
    before = _saved(work.conn, edit.record_id)
    _check_organization(work.conn, edit.data["organization_id"])
    if edit.data["organization_id"] != before["organization_id"]:
        deal_service.clear_main_contact(work.conn, edit.record_id)
    change = update(contacts).where(contacts.c.id == edit.record_id)
    work.conn.execute(change.values(**edit.data, updated_at=work.now))
    return get_contact(work.conn, edit.record_id)


def delete_impact(conn: Connection, contact_id: int) -> dict:
    contact = _with_counts(conn, contact_id)
    own = conn.scalar(select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id))
    return {"deals": contact["main_deal_count"], "activities": own}


def delete_contact(conn: Connection, contact_id: int) -> None:
    """Delete a contact and, through the database, their own activities. Their deals stay."""
    _saved(conn, contact_id)
    deal_service.clear_main_contact(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def _saved(conn: Connection, contact_id: int) -> dict:
    return found(first(conn, select(contacts).where(contacts.c.id == contact_id)), "contact")


def _with_counts(conn: Connection, contact_id: int) -> dict:
    return found(first(conn, _query().where(contacts.c.id == contact_id)), "contact")


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is not None and not exists(conn, organizations.c.id == organization_id):
        raise FieldError("organization_id", "That organization no longer exists. Choose another")
