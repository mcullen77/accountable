"""Every test uses a temporary database and a fixed day."""

import os
from datetime import date, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import config, db, tables
from backend.services import activities, contacts, deals, organizations
from backend.services.common import Writing

TODAY = date(2026, 12, 22)
NOW = datetime(2026, 12, 22, 14, 5)


def refuse_real_database(path: Path) -> None:
    if Path(path).resolve() == config.DEFAULT_DATABASE.resolve():
        raise RuntimeError("The tests must not use data/accountable.db, which holds the user's data.")


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    refuse_real_database(path)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    refuse_real_database(config.database_path())
    yield path
    db.close()


@pytest.fixture
def conn():
    """An empty database in memory, in one open transaction."""
    engine = db.make_engine(Path(":memory:"))
    with db.writing(engine).begin() as connection:
        tables.metadata.create_all(connection)
        yield connection
    engine.dispose()


def now(conn) -> Writing:
    return Writing(conn, NOW)


class Make:
    """Creates records with sensible defaults, through the services."""

    def __init__(self, work: Writing):
        self.work = work

    def at(self, when: datetime) -> "Make":
        """The same, but earlier, such as to make a deal that is late by NOW."""
        return Make(Writing(self.work.conn, when))

    def organization(self, name="Northwind", **values):
        data = {"name": name, "website": None, "industry": None, "notes": None} | values
        return organizations.create_organization(self.work, data)["id"]

    def contact(self, name="Sam Patel", organization_id=None, **values):
        return contacts.create_contact(self.work, contact_data(name, organization_id, **values))["id"]

    def deal_data(self, name="Renewal", organization_id=None, **values):
        closed = values.get("stage") in ("won", "lost")
        return {
            "name": name,
            "organization_id": organization_id or self.organization(),
            "main_contact_id": None,
            "stage": "new",
            "value_cents": 1_000_000,
            "probability": None,
            "close_date": TODAY if closed else date(2027, 1, 21),
            "lost_reason": None,
        } | values

    def deal(self, name="Renewal", organization_id=None, **values):
        return deals.create_deal(self.work, self.deal_data(name, organization_id, **values))["id"]

    def activity(self, **values):
        data = {
            "kind": "call",
            "contact_id": None,
            "deal_id": None,
            "description": "Spoke",
            "occurred_at": self.work.now,
            "follow_up_date": None,
            "done": False,
        } | values
        return activities.create_activity(self.work, data)["id"]


def contact_data(name="Sam Patel", organization_id=None, **values):
    blank = {"email": None, "phone": None, "job_title": None, "status": "lead"}
    return blank | {"name": name, "organization_id": organization_id} | values


@pytest.fixture
def make(conn):
    return Make(now(conn))


@pytest.fixture
def client():
    """The API on a freshly created sample database."""
    from backend.main import app

    with TestClient(app, base_url="http://127.0.0.1") as test_client:
        yield test_client


# So a test run never inherits these from the shell
os.environ.pop("ACCOUNTABLE_DB", None)
os.environ.pop("ACCOUNTABLE_TODAY", None)
