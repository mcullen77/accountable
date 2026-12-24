from datetime import date, timedelta

import pytest
from sqlalchemy import select, text
from sqlalchemy.exc import DBAPIError

from backend import db, tables
from backend.services import contacts, deals, timeline
from backend.services.common import Writing
from backend.services.deals import Move
from backend.tests.conftest import NOW, TODAY, Make, now

LATER = NOW + timedelta(days=3)


@pytest.fixture
def linked(make):
    """A proposal with a lead as its main contact."""
    organization = make.organization()
    contact = make.contact(organization_id=organization)
    return make.deal(organization_id=organization, main_contact_id=contact, stage="proposal"), contact


@pytest.mark.parametrize("stage,probability", [("new", 10), ("negotiation", 70), ("won", 100), ("lost", 0)])
def test_P1_P2_stage_and_probability_change_together(conn, linked, stage, probability):
    moved = deals.move_deal(now(conn), Move(linked[0], stage))
    assert (moved["stage"], moved["probability"]) == (stage, probability)


def test_A2_a_move_adds_one_entry(conn, linked):
    deals.move_deal(Writing(conn, LATER), Move(linked[0], "negotiation"))
    [entry] = timeline.of_deal(conn, linked[0])
    assert (entry["kind"], entry["from_stage"], entry["to_stage"]) == ("stage_change", "proposal", "negotiation")
    assert entry["occurred_at"] == LATER


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_P3_won_and_lost_set_the_close_date(conn, linked, stage):
    assert deals.move_deal(Writing(conn, LATER), Move(linked[0], stage))["close_date"] == LATER.date()


def test_P3_open_stages_keep_the_close_date(conn, linked):
    assert deals.move_deal(Writing(conn, LATER), Move(linked[0], "negotiation"))["close_date"] == date(2027, 1, 21)


def test_P6_won_makes_the_contact_a_customer(conn, linked):
    deal, contact = linked
    deals.move_deal(now(conn), Move(deal, "negotiation"))
    assert contacts.get_contact(conn, contact)["status"] == "lead"
    deals.move_deal(now(conn), Move(deal, "won"))
    assert contacts.get_contact(conn, contact)["status"] == "customer"


def test_P6_won_works_with_no_contact(conn, make):
    assert deals.move_deal(now(conn), Move(make.deal(), "won"))["stage"] == "won"


def test_P4_P5_lost_keeps_its_reason(conn, linked):
    lost = deals.move_deal(now(conn), Move(linked[0], "lost", lost_reason="Too dear"))
    assert lost["lost_reason"] == "Too dear"
    assert timeline.of_deal(conn, linked[0])[0]["lost_reason"] == "Too dear"


def test_P4_the_reason_is_optional(conn, linked):
    assert deals.move_deal(now(conn), Move(linked[0], "lost"))["lost_reason"] is None


def test_P5_the_latest_reason_is_shown(conn, linked):
    deals.move_deal(now(conn), Move(linked[0], "lost", lost_reason="First"))
    deals.move_deal(now(conn), Move(linked[0], "new"))
    assert deals.move_deal(now(conn), Move(linked[0], "lost"))["lost_reason"] is None


def test_P5_a_reason_is_only_kept_for_lost(conn, linked):
    deals.move_deal(now(conn), Move(linked[0], "won", lost_reason="Ignored"))
    assert timeline.of_deal(conn, linked[0])[0]["lost_reason"] is None


def test_P7_won_to_lost_and_back(conn, linked):
    deal, contact = linked
    deals.move_deal(now(conn), Move(deal, "won"))
    lost = deals.move_deal(Writing(conn, LATER), Move(deal, "lost"))
    assert (lost["close_date"], lost["probability"]) == (LATER.date(), 0)
    assert contacts.get_contact(conn, contact)["status"] == "customer"
    won = deals.move_deal(Writing(conn, LATER + timedelta(days=1)), Move(deal, "won"))
    assert (won["close_date"], won["probability"]) == (LATER.date() + timedelta(days=1), 100)


def test_P7_reopening_keeps_the_close_date_status_and_reason(conn, linked):
    deal, contact = linked
    deals.move_deal(now(conn), Move(deal, "won"))
    deals.move_deal(now(conn), Move(deal, "lost", lost_reason="Changed their mind"))
    reopened = deals.move_deal(Writing(conn, LATER), Move(deal, "negotiation"))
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
        assert deals.move_deal(now(conn), Move(deal, to_stage))["furthest_stage"] == furthest


def test_P1_a_failure_part_way_changes_nothing(isolated):
    engine = db.make_engine(isolated)
    try:
        with db.writing(engine).begin() as conn:
            tables.metadata.create_all(conn)
            make = Make(now(conn))
            organization = make.organization()
            make.deal("Already won", organization, stage="won")
            deal = make.deal("Moving", organization)
            # Placing the deal below the other one is the last step of the move
            conn.execute(
                text("CREATE TRIGGER stop BEFORE UPDATE OF position ON deals BEGIN SELECT RAISE(ABORT, 'stopped'); END")
            )
        with pytest.raises(DBAPIError, match="stopped"), db.writing(engine).begin() as conn:
            deals.move_deal(Writing(conn, LATER), Move(deal, "won"))
        with engine.begin() as conn:
            unchanged = deals.get_deal(conn, deal)
            assert (unchanged["stage"], unchanged["probability"]) == ("new", 10)
            assert conn.execute(select(tables.activities)).all() == []
    finally:
        engine.dispose()
