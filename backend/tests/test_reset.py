import sqlite3
from contextlib import closing

import pytest

from backend import db, reset, seed


@pytest.fixture
def changed(isolated):
    """A database whose first organization the user has renamed."""
    db.create_if_missing(isolated)
    with closing(sqlite3.connect(isolated)) as conn:
        conn.execute("UPDATE organizations SET name = 'Mine' WHERE id = 1")
        conn.commit()
    return isolated


def name(path):
    with closing(sqlite3.connect(path)) as conn:
        return conn.execute("SELECT name FROM organizations WHERE id = 1").fetchone()[0]


def backups(path):
    return list((path.parent / "backups").glob("*.db"))


@pytest.mark.parametrize("answer", ["n", "", "no", "what"])
def test_S5_no_changes_nothing(changed, answer):
    questions = []
    assert reset.reset(changed, ask=lambda question: questions.append(question) or answer) is False
    assert questions == [reset.QUESTION]
    assert name(changed) == "Mine" and backups(changed) == []


@pytest.mark.parametrize("answer", ["y", "Y", " yes "])
def test_S5_yes_backs_up_and_restores(changed, answer):
    assert reset.reset(changed, ask=lambda _: answer)
    assert name(changed) == "Harbour & Finch"
    [backup] = backups(changed)
    assert name(backup) == "Mine"


def test_S5_the_flag_skips_the_question(changed):
    def never(_):
        raise AssertionError("asked")

    assert reset.reset(changed, yes=True, ask=never) and reset.reset(changed, yes=True, ask=never)
    assert len(backups(changed)) == 2


def test_S5_a_failed_backup_stops_the_reset(changed):
    (changed.parent / "backups").write_text("a file where the folder should be")
    with pytest.raises(OSError):
        reset.reset(changed, yes=True)
    assert name(changed) == "Mine"


def test_S5_a_failed_refill_keeps_the_old_data(changed, monkeypatch):
    def fail(_conn):
        raise RuntimeError("stopped")

    monkeypatch.setattr(seed, "check", fail)
    with pytest.raises(RuntimeError):
        reset.reset(changed, yes=True)
    assert name(changed) == "Mine"


def test_S5_a_missing_database_is_created(isolated):
    assert reset.reset(isolated, ask=None)
    assert name(isolated) == "Harbour & Finch" and backups(isolated) == []
