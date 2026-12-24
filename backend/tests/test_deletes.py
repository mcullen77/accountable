import pytest
from sqlalchemy import select

from backend.errors import NotFound
from backend.services import contacts, deals, organizations
from backend.services.deals import Move
from backend.tables import activities
from backend.tests.conftest import now


@pytest.fixture
def setting(conn, make):
    organization = make.organization()
    sam, kim = make.contact("Sam", organization), make.contact("Kim", organization)
    deal = make.deal("One", organization, main_contact_id=sam)
    other = make.deal("Two", organization, main_contact_id=sam)
    deals.move_deal(now(conn), Move(deal, "qualified"))
    made = {"on_sam": make.activity(contact_id=sam), "on_kim": make.activity(contact_id=kim)}
    made |= {"on_deal": make.activity(deal_id=deal), "on_other": make.activity(deal_id=other)}
    return made | {"organization": organization, "sam": sam, "kim": kim, "deal": deal, "other": other}


def logged(conn):
    return set(conn.scalars(select(activities.c.id).where(activities.c.kind != "stage_change")))


def test_D2_organization(conn, setting):
    assert organizations.delete_impact(conn, setting["organization"]) == {"contacts": 2, "deals": 2}
    organizations.delete_organization(conn, setting["organization"])
    for person in ("sam", "kim"):
        assert contacts.get_contact(conn, setting[person])["organization_id"] is None
    for name in ("deal", "other"):
        deal = deals.get_deal(conn, setting[name])
        assert (deal["organization_id"], deal["main_contact_id"]) == (None, None)
    assert logged(conn) == {setting[key] for key in ("on_sam", "on_kim", "on_deal", "on_other")}
    with pytest.raises(NotFound):
        organizations.get_organization(conn, setting["organization"])


def test_D3_contact(conn, setting):
    assert contacts.delete_impact(conn, setting["sam"]) == {"deals": 2, "activities": 1}
    contacts.delete_contact(conn, setting["sam"])
    deal = deals.get_deal(conn, setting["deal"])
    assert (deal["main_contact_id"], deal["organization_id"]) == (None, setting["organization"])
    assert logged(conn) == {setting[key] for key in ("on_kim", "on_deal", "on_other")}
    with pytest.raises(NotFound):
        contacts.get_contact(conn, setting["sam"])


def test_D4_deal(conn, setting):
    assert deals.delete_impact(conn, setting["deal"]) == {"activities": 1, "stage_changes": 1}
    deals.delete_deal(conn, setting["deal"])
    assert conn.execute(select(activities).where(activities.c.deal_id == setting["deal"])).all() == []
    assert logged(conn) == {setting[key] for key in ("on_sam", "on_kim", "on_other")}
    assert contacts.get_contact(conn, setting["sam"])["main_deal_count"] == 1
    with pytest.raises(NotFound):
        deals.get_deal(conn, setting["deal"])


@pytest.mark.parametrize("remove", [organizations.delete_organization, contacts.delete_contact, deals.delete_deal])
def test_D1_nothing_missing_can_be_deleted(conn, remove):
    with pytest.raises(NotFound):
        remove(conn, 999)
