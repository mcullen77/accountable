from datetime import date, timedelta

import pytest

from backend import config, rules

TODAY = date(2026, 12, 22)
YESTERDAY, TOMORROW = TODAY - timedelta(days=1), TODAY + timedelta(days=1)


@pytest.mark.parametrize(
    "stage,probability",
    [("new", 10), ("qualified", 20), ("proposal", 40), ("negotiation", 70), ("won", 100), ("lost", 0)],
)
def test_P2_usual_probability(stage, probability):
    assert rules.usual_probability(stage) == probability


@pytest.mark.parametrize(
    "value,probability,expected", [(100, 33, 33), (4_820_000, 70, 3_374_000), (500_00, 0, 0), (0, 50, 0)]
)
def test_B2_expected_revenue_is_exact(value, probability, expected):
    assert rules.expected_cents(value, probability) == expected


@pytest.mark.parametrize("stage", rules.STAGE_IDS)
@pytest.mark.parametrize("close_date,has_passed", [(YESTERDAY, True), (TODAY, False), (TOMORROW, False)])
def test_P11_late_means_open_and_before_today(stage, close_date, has_passed):
    late = has_passed and stage not in ("won", "lost")
    assert rules.is_late({"stage": stage, "close_date": close_date}, TODAY) is late


@pytest.mark.parametrize(
    "due,done,overdue,upcoming",
    [
        (YESTERDAY, False, True, False),
        (TODAY, False, False, True),
        (TOMORROW, False, False, True),
        (TODAY + timedelta(days=900), False, False, True),
        (YESTERDAY, True, False, False),
        (TODAY, True, False, False),
        (TOMORROW, True, False, False),
        (None, False, False, False),
    ],
)
def test_A8_overdue_is_before_today_and_upcoming_is_today_or_later(due, done, overdue, upcoming):
    activity: rules.FollowUp = {"follow_up_date": due, "done": done}
    assert (rules.is_overdue(activity, TODAY), rules.is_upcoming(activity, TODAY)) == (overdue, upcoming)


@pytest.mark.parametrize("stage,furthest", [("lost", "new"), ("proposal", "proposal")])
def test_B3_furthest_stage_of_a_new_deal(stage, furthest):
    assert rules.furthest_on_create(stage) == furthest


@pytest.mark.parametrize("to_stage,furthest", [("new", "proposal"), ("won", "won"), ("lost", "proposal")])
def test_B3_furthest_stage_after_a_move(to_stage, furthest):
    assert rules.furthest_after_move("proposal", to_stage) == furthest


def test_B1_last_twelve_months_cross_the_year():
    months = rules.last_twelve_months(date(2026, 2, 28))
    assert (months[0], months[9], months[10], months[-1], len(months)) == (
        "2025-03",
        "2025-12",
        "2026-01",
        "2026-02",
        12,
    )
    assert rules.last_twelve_months(date(2026, 12, 31))[0] == "2026-01"


def test_S7_today_is_the_local_date(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TODAY")
    before = date.today()
    # A range, in case midnight passes during the test
    assert before <= config.today() <= date.today()
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2024-02-29")
    assert config.today() == date(2024, 2, 29) == config.now().date()
    assert config.now().second == 0
