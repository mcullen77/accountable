"""Reading activities: the three timelines, recent activity and follow-ups."""

from sqlalchemy import Connection, Select, or_, select

from backend import rules
from backend.services.common import first, found, many
from backend.tables import activities, contacts, deals, organizations


def query() -> Select:
    return select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name")).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        )
    )


def _newest_first(conn: Connection, *conditions, limit: int | None = None) -> list[dict]:
    order = (activities.c.occurred_at.desc(), activities.c.id.desc())
    return many(conn, query().where(*conditions).order_by(*order).limit(limit))


def of_deal(conn: Connection, deal_id: int) -> list[dict]:
    found(first(conn, select(deals.c.id).where(deals.c.id == deal_id)), "deal")
    return _newest_first(conn, activities.c.deal_id == deal_id)


def of_contact(conn: Connection, contact_id: int) -> list[dict]:
    """Their own activities, and those of deals where they are the main contact now."""
    found(first(conn, select(contacts.c.id).where(contacts.c.id == contact_id)), "contact")
    return _newest_first(conn, or_(activities.c.contact_id == contact_id, deals.c.main_contact_id == contact_id))


def of_organization(conn: Connection, organization_id: int) -> list[dict]:
    """Activities of the contacts and deals linked to the organization now, each once."""
    found(first(conn, select(organizations.c.id).where(organizations.c.id == organization_id)), "organization")
    return _newest_first(
        conn, or_(contacts.c.organization_id == organization_id, deals.c.organization_id == organization_id)
    )


def follow_up(activity: dict) -> rules.FollowUp:
    """The parts of an activity that the rules about follow-ups need."""
    return {"follow_up_date": activity["follow_up_date"], "done": activity["done"]}


def recent(conn: Connection, limit: int) -> list[dict]:
    return _newest_first(conn, limit=limit)


def follow_ups(conn: Connection) -> list[dict]:
    """Every follow-up not yet done, the earliest first."""
    return many(
        conn,
        query()
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id),
    )
