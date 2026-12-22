from datetime import timedelta

import pytest

from backend.services import contacts, deals, timeline
from backend.tests.conftest import NOW


@pytest.fixture
def setting(conn, make):
    home, away = make.organization("Home"), make.organization("Away")
    sam, kim = make.contact("Sam", home), make.contact("Kim", home)
    data = make.deal_data("Renewal", home, main_contact_id=sam)
    deal = deals.create_deal(conn, data, NOW)["id"]
    make.activity(contact_id=sam, description="sam", occurred_at=NOW - timedelta(days=3))
    make.activity(deal_id=deal, description="deal", occurred_at=NOW - timedelta(days=1))
    make.activity(contact_id=kim, description="kim", occurred_at=NOW - timedelta(days=2))
    make.activity(contact_id=make.contact("Stranger", away), description="stranger")
    make.activity(deal_id=make.deal("Elsewhere", away), description="elsewhere")
    return {"home": home, "away": away, "sam": sam, "kim": kim, "deal": deal, "data": data}


def texts(entries):
    return [entry["description"] or "moved" for entry in entries]


def test_A5_deal_activity_shows_on_the_main_contact(conn, setting):
    deals.move_deal(conn, setting["deal"], "qualified", NOW)
    assert texts(timeline.of_deal(conn, setting["deal"])) == ["moved", "deal"]
    assert texts(timeline.of_contact(conn, setting["sam"])) == ["moved", "deal", "sam"]
    assert texts(timeline.of_contact(conn, setting["kim"])) == ["kim"]


def test_A6_an_organization_combines_them_once_each_and_labelled(conn, setting):
    entries = timeline.of_organization(conn, setting["home"])
    assert texts(entries) == ["deal", "kim", "sam"]
    assert [(entry["contact_name"], entry["deal_name"]) for entry in entries] == [
        (None, "Renewal"), ("Kim", None), ("Sam", None)
    ]  # fmt: skip


def test_A4_newest_first_with_ties_in_order(conn, make, setting):
    for text in ("first", "second"):
        make.activity(deal_id=setting["deal"], description=text)
    deals.move_deal(conn, setting["deal"], "qualified", NOW)
    assert texts(timeline.of_deal(conn, setting["deal"])) == ["moved", "second", "first", "deal"]


def test_A7_a_contact_who_moves_takes_their_history(conn, setting):
    person = {"name": "Sam", "email": None, "phone": None, "job_title": None, "status": "lead"}
    contacts.update_contact(conn, setting["sam"], person | {"organization_id": setting["away"]}, NOW)
    assert texts(timeline.of_organization(conn, setting["home"])) == ["deal", "kim"]
    assert "sam" in texts(timeline.of_organization(conn, setting["away"]))
    assert texts(timeline.of_contact(conn, setting["sam"])) == ["sam"]


def test_A7_a_new_main_contact_sees_the_deals_history(conn, setting):
    deals.update_deal(conn, setting["deal"], setting["data"] | {"main_contact_id": setting["kim"]}, NOW)
    assert texts(timeline.of_contact(conn, setting["kim"])) == ["deal", "kim"]
    assert texts(timeline.of_contact(conn, setting["sam"])) == ["sam"]
