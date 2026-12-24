from datetime import date, timedelta

import pytest

from backend import rules
from backend.errors import FieldError
from backend.services import contacts, deals, organizations, timeline
from backend.services.common import Edit, Writing
from backend.services.deals import Move
from backend.tests.conftest import NOW, TODAY, now

YESTERDAY, TOMORROW = TODAY - timedelta(days=1), TODAY + timedelta(days=1)


@pytest.mark.parametrize("stage", rules.STAGE_IDS)
def test_P10_create_in_each_stage(conn, make, stage):
    below = make.deal("Below", stage=stage)
    deal = deals.get_deal(conn, make.deal(stage=stage))
    assert (deal["stage"], deal["probability"]) == (stage, rules.usual_probability(stage))
    assert deal["furthest_stage"] == ("new" if stage == "lost" else stage)
    assert (deal["position"], deals.get_deal(conn, below)["position"]) == (0, 1)
    assert timeline.of_deal(conn, deal["id"]) == []


def test_P2_a_typed_probability_is_kept(conn, make):
    assert deals.get_deal(conn, make.deal(probability=55))["probability"] == 55
    assert deals.get_deal(conn, make.deal(probability=0))["probability"] == 0


def test_P2_editing_without_changing_stage_keeps_the_probability(conn, make):
    data = make.deal_data(probability=55)
    deal = deals.create_deal(now(conn), data)
    edited = deals.update_deal(now(conn), Edit(deal["id"], data | {"name": "New name", "probability": None}))
    assert (edited["name"], edited["probability"]) == ("New name", 55)


def test_P2_P3_typed_values_win_in_the_same_save(conn, make):
    data = make.deal_data()
    deal = deals.create_deal(now(conn), data)["id"]
    typed = data | {"stage": "won", "probability": 90, "close_date": date(2026, 12, 1)}
    edited = deals.update_deal(now(conn), Edit(deal, typed))
    assert (edited["probability"], edited["close_date"]) == (90, date(2026, 12, 1))


def test_P2_P3_values_left_out_give_the_defaults(conn, make):
    data = make.deal_data(probability=55)
    deal = deals.create_deal(now(conn), data)["id"]
    blank = {"probability": None, "close_date": None}
    edited = deals.update_deal(now(conn), Edit(deal, data | blank | {"stage": "lost", "lost_reason": "Price"}))
    assert (edited["probability"], edited["close_date"], edited["lost_reason"]) == (0, TODAY, "Price")


def test_P1_the_edit_form_goes_through_move_deal(conn, make):
    organization = make.organization()
    contact = make.contact(organization_id=organization)
    other = make.deal("Other", organization, stage="won")
    data = make.deal_data(organization_id=organization, main_contact_id=contact)
    deal = deals.create_deal(now(conn), data)["id"]
    edited = deals.update_deal(now(conn), Edit(deal, data | {"stage": "won", "close_date": TODAY}))
    assert contacts.get_contact(conn, contact)["status"] == "customer"
    assert [entry["to_stage"] for entry in timeline.of_deal(conn, deal)] == ["won"]
    assert (edited["position"], deals.get_deal(conn, other)["position"]) == (0, 1)


def test_P6_creating_in_won_makes_the_contact_a_customer(conn, make):
    organization = make.organization()
    contact = make.contact(organization_id=organization)
    make.deal(organization_id=organization, main_contact_id=contact, stage="won")
    assert contacts.get_contact(conn, contact)["status"] == "customer"


def test_P3_a_close_date_is_needed_for_open_deals(conn, make):
    with pytest.raises(FieldError):
        make.deal(close_date=None)
    assert deals.get_deal(conn, make.deal(stage="won", close_date=None))["close_date"] == TODAY
    data = make.deal_data()
    deal = deals.create_deal(now(conn), data)["id"]
    with pytest.raises(FieldError):
        deals.update_deal(now(conn), Edit(deal, data | {"close_date": None}))


def test_R7_the_organization_must_exist(make):
    with pytest.raises(FieldError) as error:
        make.deal(organization_id=999)
    assert error.value.field == "organization_id"


def test_R8_a_deal_with_no_organization_can_still_be_moved(conn, make):
    organization = make.organization()
    deal = make.deal(organization_id=organization)
    organizations.delete_organization(conn, organization)
    moved = deals.move_deal(now(conn), Move(deal, "won"))
    assert (moved["organization_id"], moved["organization_name"], moved["stage"]) == (None, None, "won")


@pytest.mark.parametrize("stage", rules.STAGE_IDS)
def test_P14_a_new_close_date_fits_the_stage(conn, make, stage):
    allowed, refused = (TOMORROW, YESTERDAY) if rules.is_open(stage) else (YESTERDAY, TOMORROW)
    data = make.deal_data(stage=stage, close_date=TODAY)
    deal = deals.create_deal(now(conn), data)["id"]
    assert deals.update_deal(now(conn), Edit(deal, data | {"close_date": allowed}))["close_date"] == allowed
    for save in (
        lambda: deals.create_deal(now(conn), data | {"close_date": refused}),
        lambda: deals.update_deal(now(conn), Edit(deal, data | {"close_date": refused})),
    ):
        with pytest.raises(FieldError) as error:
            save()
        assert error.value.field == "close_date"


def test_P14_a_late_deal_can_be_edited_and_moved_without_a_new_date(conn, make):
    data = make.deal_data(close_date=YESTERDAY)
    deal = deals.create_deal(Writing(conn, NOW - timedelta(days=30)), data)["id"]
    edited = deals.update_deal(now(conn), Edit(deal, data | {"name": "New name", "stage": "proposal"}))
    assert (edited["name"], edited["stage"], edited["close_date"]) == ("New name", "proposal", YESTERDAY)


def test_P14_reopening_in_the_form_keeps_a_past_close_date(conn, make):
    data = make.deal_data(stage="won", close_date=YESTERDAY)
    deal = deals.create_deal(now(conn), data)["id"]
    assert deals.update_deal(now(conn), Edit(deal, data | {"stage": "new"}))["close_date"] == YESTERDAY


def test_P14_closing_a_deal_does_not_keep_a_future_date(conn, make):
    data = make.deal_data(close_date=TOMORROW)
    deal = deals.create_deal(now(conn), data)["id"]
    with pytest.raises(FieldError):
        deals.update_deal(now(conn), Edit(deal, data | {"stage": "won"}))
    assert deals.get_deal(conn, deal)["stage"] == "new"
