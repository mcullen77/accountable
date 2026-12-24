import pytest

from backend.errors import FieldError
from backend.services import contacts, deals
from backend.services.common import Edit
from backend.tests.conftest import contact_data, now


@pytest.fixture
def setting(conn, make):
    home, away = make.organization("Home"), make.organization("Away")
    sam, kim, loner = make.contact("Sam", home), make.contact("Kim", away), make.contact("Loner")
    data = make.deal_data(organization_id=home, main_contact_id=sam)
    deal = deals.create_deal(now(conn), data)["id"]
    return {"home": home, "away": away, "sam": sam, "kim": kim, "loner": loner, "deal": deal, "data": data}


def main_contact(conn, setting):
    return deals.get_deal(conn, setting["deal"])["main_contact_id"]


@pytest.mark.parametrize("who", ["kim", "loner"])
def test_R9_only_the_organizations_contacts_are_accepted(conn, make, setting, who):
    with pytest.raises(FieldError) as error:
        make.deal(organization_id=setting["home"], main_contact_id=setting[who])
    assert error.value.field == "main_contact_id"
    with pytest.raises(FieldError):
        deals.update_deal(now(conn), Edit(setting["deal"], setting["data"] | {"main_contact_id": setting[who]}))
    with pytest.raises(FieldError):
        make.deal(organization_id=setting["home"], main_contact_id=999)


def test_R10_cleared_when_the_deals_organization_changes(conn, setting):
    deals.update_deal(now(conn), Edit(setting["deal"], setting["data"] | {"organization_id": setting["away"]}))
    assert main_contact(conn, setting) is None


def test_R10_a_new_main_contact_can_be_chosen_with_the_new_organization(conn, setting):
    change = {"organization_id": setting["away"], "main_contact_id": setting["kim"]}
    deals.update_deal(now(conn), Edit(setting["deal"], setting["data"] | change))
    assert main_contact(conn, setting) == setting["kim"]


@pytest.mark.parametrize("to", ["away", None])
def test_R10_cleared_when_the_contact_moves_or_has_none(conn, setting, to):
    contacts.update_contact(now(conn), Edit(setting["sam"], contact_data("Sam", setting.get(to))))
    assert main_contact(conn, setting) is None


def test_R10_kept_when_only_other_details_change(conn, setting):
    contacts.update_contact(now(conn), Edit(setting["sam"], contact_data("Samuel", setting["home"])))
    assert main_contact(conn, setting) == setting["sam"]
