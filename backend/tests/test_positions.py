from datetime import date

import pytest

from backend.errors import FieldError
from backend.services import deals, pipeline, timeline
from backend.services.deals import Move
from backend.tests.conftest import TODAY, now


@pytest.fixture
def board(conn, make):
    """Three deals in Proposal, A at the top, and D in New."""
    organization = make.organization()
    made = {name: make.deal(name, organization, stage="proposal") for name in "CBA"}
    return made | {"D": make.deal("D", organization)}


def column(conn, stage):
    found = next(c for c in pipeline.get_pipeline(conn, TODAY)["columns"] if c["stage"] == stage)
    return "".join(deal["name"] for deal in found["deals"])


@pytest.mark.parametrize("before,order", [("A", "DABC"), ("B", "ADBC"), ("C", "ABDC"), (None, "ABCD")])
def test_P8_drop_anywhere_in_another_column(conn, board, before, order):
    deals.move_deal(now(conn), Move(board["D"], "proposal", before_deal_id=board.get(before)))
    assert column(conn, "proposal") == order
    assert column(conn, "new") == ""


@pytest.mark.parametrize(
    "deal,before,order", [("C", "A", "CAB"), ("A", "C", "BAC"), ("A", None, "BCA"), ("B", "C", "ABC")]
)
def test_P8_reorder_within_a_column(conn, board, deal, before, order):
    deals.move_deal(now(conn), Move(board[deal], "proposal", before_deal_id=board.get(before)))
    assert column(conn, "proposal") == order


def test_P2_reordering_adds_no_entry_and_keeps_a_typed_probability(conn, make):
    organization = make.organization()
    first = make.deal("A", organization, probability=33)
    make.deal("B", organization)
    moved = deals.move_deal(now(conn), Move(first, "new"))
    assert moved["probability"] == 33
    assert timeline.of_deal(conn, first) == []


def test_P8_hidden_deals_keep_their_place(conn, make):
    """Old won deals are on no board, but are still in the column's order."""
    organization = make.organization()
    old = {"stage": "won", "close_date": date(2026, 1, 5)}
    recent = {"stage": "won", "close_date": date(2026, 12, 1)}
    make.deal("z", organization, **old)
    bottom = make.deal("B", organization, **recent)
    make.deal("y", organization, **old)
    top = make.deal("A", organization, **recent)
    make.deal("x", organization, **old)
    for before, order in [(top, "NAB"), (bottom, "ANB"), (None, "ABN")]:
        new = make.deal("N", organization)
        deals.move_deal(now(conn), Move(new, "won", before_deal_id=before))
        assert column(conn, "won") == order
        deals.delete_deal(conn, new)


def test_P8_a_deal_in_another_column_is_refused(conn, board):
    for before in (board["D"], 999):
        with pytest.raises(FieldError):
            deals.move_deal(now(conn), Move(board["A"], "proposal", before_deal_id=before))
    with pytest.raises(FieldError):
        deals.move_deal(now(conn), Move(board["D"], "proposal", before_deal_id=board["D"]))


def test_P8_positions_have_no_gaps(conn, board):
    deals.move_deal(now(conn), Move(board["B"], "new", before_deal_id=board["D"]))
    for stage, positions in [("proposal", [0, 1]), ("new", [0, 1])]:
        rows = deals.list_deals(conn, deals.deals.c.stage == stage)
        assert sorted(deal["position"] for deal in rows) == positions
