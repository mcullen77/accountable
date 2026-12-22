from sqlalchemy import Connection, Select, select

from backend.services.common import many
from backend.tables import contacts, deals, organizations

LIMIT = 5


def search(conn: Connection, text: str) -> dict:
    """Up to five of each kind whose name contains the text, those that start with it first.

    Names are compared in Python, so any letter case matches in any alphabet.
    """
    wanted = text.strip().casefold()

    def matches(query: Select) -> list[dict]:
        if not wanted:
            return []
        found = [row for row in many(conn, query) if wanted in row["name"].casefold()]
        found.sort(key=lambda row: (not row["name"].casefold().startswith(wanted), row["name"].casefold(), row["id"]))
        return found[:LIMIT]

    return {
        "organizations": matches(select(organizations.c.id, organizations.c.name, organizations.c.industry)),
        "contacts": matches(
            select(
                contacts.c.id, contacts.c.name, contacts.c.status, organizations.c.name.label("organization_name")
            ).select_from(contacts.outerjoin(organizations))
        ),
        "deals": matches(select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value_cents)),
    }
