from datetime import date, datetime, timedelta

import pytest

from backend.errors import Conflict, FieldError, NotFound
from backend.services import activities, deals, timeline
from backend.services.common import Edit, Writing
from backend.services.deals import Move
from backend.tests.conftest import NOW, TODAY, now

DUE = date(2026, 12, 24)


def change(**values):
    blank = {"kind": "note", "description": "Edited", "occurred_at": None, "follow_up_date": None, "done": False}
    return blank | values


def test_A1_exactly_one_of_contact_and_deal(make):
    contact, deal = make.contact(), make.deal()
    assert make.activity(contact_id=contact) and make.activity(deal_id=deal)
    with pytest.raises(FieldError):
        make.activity(contact_id=contact, deal_id=deal)


@pytest.mark.parametrize("links", [{}, {"contact_id": 999}, {"deal_id": 999}])
def test_A1_the_contact_or_deal_must_exist(make, links):
    with pytest.raises(FieldError):
        make.activity(**links)


def test_A1_log_edit_and_delete(conn, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact, occurred_at=None)
    assert activities.get_activity(conn, activity)["occurred_at"] == NOW
    when = datetime(2026, 12, 1, 9, 30)
    edited = activities.update_activity(now(conn), Edit(activity, change(occurred_at=when)))
    assert (edited["kind"], edited["description"], edited["occurred_at"]) == ("note", "Edited", when)
    assert edited["contact_id"] == contact
    activities.delete_activity(conn, activity)
    with pytest.raises(NotFound):
        activities.get_activity(conn, activity)


def test_A8_done_and_undone(conn, make):
    activity = make.activity(contact_id=make.contact(), follow_up_date=DUE)
    assert [item["id"] for item in timeline.follow_ups(conn)] == [activity]
    assert activities.set_done(now(conn), Edit(activity, {"done": True}))["done"] is True
    assert timeline.follow_ups(conn) == []
    assert activities.set_done(now(conn), Edit(activity, {"done": False}))["done"] is False


def test_A8_only_a_follow_up_can_be_done(conn, make):
    contact = make.contact()
    plain = make.activity(contact_id=contact, done=True)
    assert activities.get_activity(conn, plain)["done"] is False
    with pytest.raises(Conflict):
        activities.set_done(now(conn), Edit(plain, {"done": True}))
    finished = make.activity(contact_id=contact, follow_up_date=DUE, done=True)
    assert activities.update_activity(now(conn), Edit(finished, change(done=True)))["done"] is False


def test_A3_stage_changes_cannot_be_edited_or_deleted(conn, make):
    deal = make.deal()
    deals.move_deal(now(conn), Move(deal, "won"))
    entry = timeline.of_deal(conn, deal)[0]["id"]
    with pytest.raises(Conflict):
        activities.update_activity(now(conn), Edit(entry, change()))
    with pytest.raises(Conflict):
        activities.delete_activity(conn, entry)
    with pytest.raises(Conflict):
        activities.set_done(now(conn), Edit(entry, {"done": True}))
    assert len(timeline.of_deal(conn, deal)) == 1


def test_A9_an_activity_can_be_logged_late_but_not_in_the_future(conn, make):
    contact, minute = make.contact(), timedelta(minutes=1)
    activity = make.activity(contact_id=contact, occurred_at=NOW - timedelta(days=400))
    make.activity(contact_id=contact, occurred_at=NOW)
    with pytest.raises(FieldError) as error:
        make.activity(contact_id=contact, occurred_at=NOW + minute)
    assert error.value.field == "occurred_at"
    with pytest.raises(FieldError):
        activities.update_activity(now(conn), Edit(activity, change(occurred_at=NOW + minute)))


def test_A9_a_new_follow_up_is_today_or_later(conn, make):
    contact, yesterday = make.contact(), TODAY - timedelta(days=1)
    activity = make.activity(contact_id=contact, follow_up_date=TODAY)
    with pytest.raises(FieldError) as error:
        make.activity(contact_id=contact, follow_up_date=yesterday)
    assert error.value.field == "follow_up_date"
    with pytest.raises(FieldError):
        activities.update_activity(now(conn), Edit(activity, change(follow_up_date=yesterday)))


def test_A9_saved_dates_are_left_alone(conn, make):
    activity = make.activity(contact_id=make.contact(), follow_up_date=DUE)
    much_later = NOW + timedelta(days=30)
    edited = activities.update_activity(
        Writing(conn, much_later), Edit(activity, change(follow_up_date=DUE, done=True))
    )
    assert (edited["description"], edited["follow_up_date"], edited["done"]) == ("Edited", DUE, True)
    # Such as after the computer's clock has gone back
    earlier = NOW - timedelta(hours=1)
    assert (
        activities.update_activity(Writing(conn, earlier), Edit(activity, change(occurred_at=NOW)))["occurred_at"]
        == NOW
    )
