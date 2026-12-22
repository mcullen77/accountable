import pytest

from backend.services.search import search


def names(found):
    return {kind: [hit["name"] for hit in hits] for kind, hits in found.items()}


@pytest.mark.parametrize("text", ["north", "NORTH", "  North "])
def test_R3_any_letter_case_and_every_kind(conn, make, text):
    organization = make.organization("Northwind", industry="Retail")
    make.contact("Anna Northcott", organization, status="qualified")
    make.deal("Move north", organization)
    make.contact("Someone else")
    found = search(conn, text)
    assert names(found) == {"organizations": ["Northwind"], "contacts": ["Anna Northcott"], "deals": ["Move north"]}
    assert found["organizations"][0]["industry"] == "Retail"
    assert (found["contacts"][0]["status"], found["contacts"][0]["organization_name"]) == ("qualified", "Northwind")


def test_R3_accented_capitals(conn, make):
    make.contact("Élodie Ångström")
    assert names(search(conn, "élodie å"))["contacts"] == ["Élodie Ångström"]


def test_R3_wildcards_are_text(conn, make):
    for name in ("100% Cotton", "Snake_case", "Plain"):
        make.organization(name)
    assert names(search(conn, "%"))["organizations"] == ["100% Cotton"]
    assert names(search(conn, "_"))["organizations"] == ["Snake_case"]


def test_R3_five_at_most_and_names_that_start_with_it_first(conn, make):
    for number in range(7):
        make.contact(f"A Smith {number}")
    make.contact("Smith Jones")
    found = names(search(conn, "smith"))["contacts"]
    assert len(found) == 5 and found[0] == "Smith Jones"


def test_R3_empty_text_finds_nothing(conn, make):
    make.organization()
    assert names(search(conn, "  ")) == {"organizations": [], "contacts": [], "deals": []}
