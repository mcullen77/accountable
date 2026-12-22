import pytest
from fastapi.testclient import TestClient

from backend import config, db, seed
from backend.main import app
from backend.tests.conftest import refuse_real_database


def start():
    """Start the app as a new process would, with no connections left over."""
    db._engine_for.cache_clear()
    return TestClient(app, base_url="http://127.0.0.1")


def test_S2_created_and_seeded_when_missing(isolated):
    assert not isolated.exists()
    with start() as client:
        assert len(client.get("/api/deals").json()) == 60
    assert isolated.exists() and not list(isolated.parent.glob("*.new"))


def test_S4_changes_survive_a_restart(isolated):
    with start() as client:
        made = client.post("/api/organizations", json={"name": "Kept"}).json()["id"]
        client.delete("/api/deals/1")
    db.reader().dispose()
    with start() as client:
        assert client.get(f"/api/organizations/{made}").json()["name"] == "Kept"
        assert client.get("/api/deals/1").status_code == 404


def test_S4_an_emptied_database_is_not_refilled(isolated):
    with start() as client:
        for kind in ("deals", "contacts", "organizations"):
            for record in client.get(f"/api/{kind}").json():
                client.delete(f"/api/{kind}/{record['id']}")
    db.reader().dispose()
    with start() as client:
        assert client.get("/api/meta").json()["counts"] == {
            "overdue_follow_ups": 0, "late_deals": 0, "deals": 0, "organizations": 0, "contacts": 0
        }  # fmt: skip
        assert client.get("/api/activities").status_code == 405


def test_S2_an_interrupted_start_leaves_no_database(isolated, monkeypatch):
    with monkeypatch.context() as patch:
        patch.setattr(seed, "check", lambda conn: (_ for _ in ()).throw(RuntimeError("stopped")))
        with pytest.raises(RuntimeError):
            db.create_if_missing(isolated)
    assert not isolated.exists()
    assert db.create_if_missing(isolated)


def test_L8_the_tests_refuse_the_users_database():
    with pytest.raises(RuntimeError):
        refuse_real_database(config.DEFAULT_DATABASE)
    assert config.database_path() != config.DEFAULT_DATABASE
