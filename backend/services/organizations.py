from datetime import datetime

from sqlalchemy import Connection, Select, delete, func, insert, select, update

from backend import rules
from backend.services import contacts as contact_service
from backend.services import deals as deal_service
from backend.services.common import many, one
from backend.tables import contacts, deals, organizations


def _query() -> Select:
    def of_deals(value, *conditions):
        return (
            select(value)
            .where(deals.c.organization_id == organizations.c.id, *conditions)
            .correlate(organizations)
            .scalar_subquery()
        )

    is_open = deals.c.stage.in_(rules.OPEN_STAGES)
    contact_count = (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .correlate(organizations)
        .scalar_subquery()
    )
    return select(
        organizations,
        contact_count.label("contact_count"),
        of_deals(func.count()).label("deal_count"),
        of_deals(func.count(), is_open).label("open_deal_count"),
        of_deals(func.coalesce(func.sum(deals.c.value_cents), 0), is_open).label("open_value_cents"),
    )


def list_organizations(conn: Connection) -> list[dict]:
    return many(conn, _query().order_by(func.lower(organizations.c.name), organizations.c.id))


def get_organization(conn: Connection, organization_id: int) -> dict:
    organization = one(conn, _query().where(organizations.c.id == organization_id), "organization")
    return organization | {
        "contacts": contact_service.list_contacts(conn, organization_id=organization_id),
        "deals": deal_service.list_deals(conn, deals.c.organization_id == organization_id),
    }


def create_organization(conn: Connection, data: dict, now: datetime) -> dict:
    result = conn.execute(insert(organizations).values(**data, created_at=now, updated_at=now))
    return get_organization(conn, result.inserted_primary_key[0])


def update_organization(conn: Connection, organization_id: int, data: dict, now: datetime) -> dict:
    one(conn, select(organizations.c.id).where(organizations.c.id == organization_id), "organization")
    conn.execute(update(organizations).where(organizations.c.id == organization_id).values(**data, updated_at=now))
    return get_organization(conn, organization_id)


def delete_impact(conn: Connection, organization_id: int) -> dict:
    organization = one(conn, _query().where(organizations.c.id == organization_id), "organization")
    return {"contacts": organization["contact_count"], "deals": organization["deal_count"]}


def delete_organization(conn: Connection, organization_id: int) -> None:
    """Delete an organization. Its contacts and deals stay, and its deals lose their main contact."""
    one(conn, select(organizations.c.id).where(organizations.c.id == organization_id), "organization")
    deal_service.clear_main_contacts_at(conn, organization_id)
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
