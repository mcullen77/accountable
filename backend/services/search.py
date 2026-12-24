from sqlalchemy import Connection, select

from backend.services.common import many
from backend.tables import contacts, deals, organizations

LIMIT = 5

QUERIES = {
    "organizations": select(organizations.c.id, organizations.c.name, organizations.c.industry),
    "contacts": select(
        contacts.c.id, contacts.c.name, contacts.c.status, organizations.c.name.label("organization_name")
    ).select_from(contacts.outerjoin(organizations)),
    "deals": select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value_cents),
}


def search(conn: Connection, text: str) -> dict:
    """Up to five of each kind whose name contains the text, those that start with it first."""
    wanted = text.strip().casefold()
    if not wanted:
        return {kind: [] for kind in QUERIES}
    return {kind: _best_matches(many(conn, query), wanted) for kind, query in QUERIES.items()}


def _best_matches(rows: list[dict], wanted: str) -> list[dict]:
    """Names are compared in Python, so any letter case matches in any alphabet."""

    def rank(row: dict) -> tuple:
        name = row["name"].casefold()
        return not name.startswith(wanted), name, row["id"]

    return sorted((row for row in rows if wanted in row["name"].casefold()), key=rank)[:LIMIT]
