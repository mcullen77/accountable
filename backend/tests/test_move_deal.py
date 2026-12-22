from datetime import date, datetime, timedelta

import pytest
from sqlalchemy import select

from backend import db, tables
from backend.services import contacts, deals, timeline
from backend.tests.conftest import NOW, TODAY, Make

LATER = NOW + timedelta(days=3)


@pytest.fixture
def linked(make):
    """A proposal with a lead as its main contact."""
    organization = make.organization()
    contact = make.contact(organization_id=organization)
    return make.deal(organization_id=organization, main_contact_id=contact, stage="proposal"), contact


@pytest.mark.parametrize("stage,probability", [("new", 10), ("negotiation", 70), ("won", 100), ("lost", 0)])
def test_P1_P2_stage_and_probability_change_together(conn, linked, stage, probability):
    moved = deals.move_deal(conn, linked[0], stage, NOW)
    assert (moved["stage"], moved["probability"]) == (stage, probability)


def test_A2_a_move_adds_one_entry(conn, linked):
    deals.move_deal(conn, linked[0], "negotiation", LATER)
    [entry] = timeline.of_deal(conn, linked[0])
    assert (entry["kind"], entry["from_stage"], entry["to_stage"]) == ("stage_change", "proposal", "negotiation")
    assert entry["occurred_at"] == LATER


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_P3_won_and_lost_set_the_close_date(conn, linked, stage):
    assert deals.move_deal(conn, linked[0], stage, LATER)["close_date"] == LATER.date()


def test_P3_open_stages_keep_the_close_date(conn, linked):
    assert deals.move_deal(conn, linked[0], "negotiation", LATER)["close_date"] == date(2027, 1, 21)


def test_P6_won_makes_the_contact_a_customer(conn, linked):
    deal, contact = linked
    deals.move_deal(conn, deal, "negotiation", NOW)
    assert contacts.get_contact(conn, contact)["status"] == "lead"
    deals.move_deal(conn, deal, "won", NOW)
    assert contacts.get_contact(conn, contact)["status"] == "customer"


def test_P6_won_works_with_no_contact(conn, make):
    assert deals.move_deal(conn, make.deal(), "won", NOW)["stage"] == "won"


def test_P4_P5_lost_keeps_its_reason(conn, linked):
    lost = deals.move_deal(conn, linked[0], "lost", NOW, lost_reason="Too dear")
    assert lost["lost_reason"] == "Too dear"
    assert timeline.of_deal(conn, linked[0])[0]["lost_reason"] == "Too dear"


def test_P4_the_reason_is_optional(conn, linked):
    assert deals.move_deal(conn, linked[0], "lost", NOW)["lost_reason"] is None


def test_P5_the_latest_reason_is_shown(conn, linked):
    deals.move_deal(conn, linked[0], "lost", NOW, lost_reason="First")
    deals.move_deal(conn, linked[0], "new", NOW)
    assert deals.move_deal(conn, linked[0], "lost", NOW)["lost_reason"] is None


def test_P5_a_reason_is_only_kept_for_lost(conn, linked):
    deals.move_deal(conn, linked[0], "won", NOW, lost_reason="Ignored")
    assert timeline.of_deal(conn, linked[0])[0]["lost_reason"] is None


def test_P7_won_to_lost_and_back(conn, linked):
    deal, contact = linked
    deals.move_deal(conn, deal, "won", NOW)
    lost = deals.move_deal(conn, deal, "lost", LATER)
    assert (lost["close_date"], lost["probability"]) == (LATER.date(), 0)
    assert contacts.get_contact(conn, contact)["status"] == "customer"
    won = deals.move_deal(conn, deal, "won", LATER + timedelta(days=1))
    assert (won["close_date"], won["probability"]) == (LATER.date() + timedelta(days=1), 100)


def test_P7_reopening_keeps_the_close_date_status_and_reason(conn, linked):
    deal, contact = linked
    deals.move_deal(conn, deal, "won", NOW)
    deals.move_deal(conn, deal, "lost", NOW, lost_reason="Changed their mind")
    reopened = deals.move_deal(conn, deal, "negotiation", LATER)
    assert (reopened["close_date"], reopened["probability"]) == (TODAY, 70)
    assert reopened["lost_reason"] is None
    assert contacts.get_contact(conn, contact)["status"] == "customer"
    entries = timeline.of_deal(conn, deal)
    assert (entries[0]["from_stage"], entries[0]["to_stage"]) == ("lost", "negotiation")
    assert entries[1]["lost_reason"] == "Changed their mind"


def test_B3_furthest_stage_follows_every_move(conn, make):
    deal = make.deal()
    steps = [("proposal", "proposal"), ("qualified", "proposal"), ("lost", "proposal"), ("negotiation", "negotiation")]
    for to_stage, furthest in [*steps, ("won", "won"), ("new", "won"), ("lost", "won")]:
        assert deals.move_deal(conn, deal, to_stage, NOW)["furthest_stage"] == furthest


def test_P1_a_failure_part_way_changes_nothing(isolated, monkeypatch):
    engine = db.make_engine(isolated)
    try:
        with db.writing(engine).begin() as conn:
            tables.metadata.create_all(conn)
            deal = Make(conn).deal()

        def fail(*_):
            raise RuntimeError("stopped")

        monkeypatch.setattr(deals, "_renumber", fail)
        with pytest.raises(RuntimeError), db.writing(engine).begin() as conn:
            deals.move_deal(conn, deal, "won", datetime(2027, 1, 1))
        with engine.begin() as conn:
            unchanged = deals.get_deal(conn, deal)
            assert (unchanged["stage"], unchanged["probability"]) == ("new", 10)
            assert conn.execute(select(tables.activities)).all() == []
    finally:
        engine.dispose()
