from datetime import timedelta

import pytest

from backend.services import pipeline
from backend.tests.conftest import NOW, TODAY


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_P12_ninety_days(conn, make, stage):
    organization = make.organization()
    for days in (0, 90, 91, 400):
        make.deal(str(days), organization, stage=stage, close_date=TODAY - timedelta(days=days))
    board = {column["stage"]: column for column in pipeline.get_pipeline(conn, TODAY)["columns"]}
    assert {deal["name"] for deal in board[stage]["deals"]} == {"0", "90"}
    assert (board[stage]["count"], board[stage]["value_cents"]) == (2, 2_000_000)


def test_P12_open_deals_always_show(conn, make):
    make.at(NOW - timedelta(days=500)).deal(close_date=TODAY - timedelta(days=400))
    assert pipeline.get_pipeline(conn, TODAY)["columns"][0]["count"] == 1


def test_P9_column_and_board_totals(conn, make):
    organization = make.organization()
    make.deal("A", organization, value_cents=100_00)
    make.deal("B", organization, value_cents=300_00, probability=50)
    make.deal("C", organization, stage="proposal", value_cents=50_00)
    make.deal("W", organization, stage="won", value_cents=900_00, close_date=TODAY)
    board = pipeline.get_pipeline(conn, TODAY)
    assert [column["stage"] for column in board["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    figures = [(column["count"], column["value_cents"], column["expected_cents"]) for column in board["columns"]]
    assert figures == [(2, 40000, 16000), (0, 0, 0), (1, 5000, 2000), (0, 0, 0), (1, 90000, 90000), (0, 0, 0)]
    assert board["totals"] == {"count": 3, "value_cents": 45000, "expected_cents": 18000}
