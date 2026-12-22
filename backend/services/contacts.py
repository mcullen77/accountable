from datetime import datetime

from sqlalchemy import Connection, Select, delete, func, insert, select, update

from backend.errors import FieldError
from backend.services import deals as deal_service
from backend.services.common import exists, many, one
from backend.tables import activities, contacts, deals, organizations


def _query() -> Select:
    main_deals = (
        select(func.count()).where(deals.c.main_contact_id == contacts.c.id).correlate(contacts).scalar_subquery()
    )
    return select(
        contacts, organizations.c.name.label("organization_name"), main_deals.label("main_deal_count")
    ).select_from(contacts.outerjoin(organizations))


def list_contacts(conn: Connection, status: str | None = None, organization_id: int | None = None) -> list[dict]:
    query = _query().order_by(func.lower(contacts.c.name), contacts.c.id)
    if status is not None:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    return many(conn, query)


def get_contact(conn: Connection, contact_id: int) -> dict:
    contact = one(conn, _query().where(contacts.c.id == contact_id), "contact")
    return contact | {"deals": deal_service.list_deals(conn, deals.c.main_contact_id == contact_id)}


def create_contact(conn: Connection, data: dict, now: datetime) -> dict:
    _check_organization(conn, data["organization_id"])
    result = conn.execute(insert(contacts).values(**data, created_at=now, updated_at=now))
    return get_contact(conn, result.inserted_primary_key[0])


def update_contact(conn: Connection, contact_id: int, data: dict, now: datetime) -> dict:
    before = one(conn, select(contacts).where(contacts.c.id == contact_id), "contact")
    _check_organization(conn, data["organization_id"])
    if data["organization_id"] != before["organization_id"]:
        deal_service.clear_main_contact(conn, contact_id)
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**data, updated_at=now))
    return get_contact(conn, contact_id)


def delete_impact(conn: Connection, contact_id: int) -> dict:
    contact = one(conn, _query().where(contacts.c.id == contact_id), "contact")
    own = conn.scalar(select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id))
    return {"deals": contact["main_deal_count"], "activities": own}


def delete_contact(conn: Connection, contact_id: int) -> None:
    """Delete a contact and, through the database, their own activities. Their deals stay."""
    one(conn, select(contacts.c.id).where(contacts.c.id == contact_id), "contact")
    deal_service.clear_main_contact(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is not None and not exists(conn, organizations, organization_id):
        raise FieldError("organization_id", "That organization no longer exists. Choose another")
