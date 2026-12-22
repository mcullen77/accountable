from datetime import date, timedelta

import pytest

from backend import config, rules

TODAY = date(2026, 12, 22)
YESTERDAY, TOMORROW = TODAY - timedelta(days=1), TODAY + timedelta(days=1)


@pytest.mark.parametrize(
    "stage,probability", [("new", 10), ("qualified", 20), ("proposal", 40), ("negotiation", 70), ("won", 100), ("lost", 0)]
)
def test_P2_usual_probability(stage, probability):
    assert rules.usual_probability(stage) == probability


@pytest.mark.parametrize("value,probability,expected", [(100, 33, 33), (4_820_000, 70, 3_374_000), (500_00, 0, 0), (0, 50, 0)])
def test_B2_expected_revenue_is_exact(value, probability, expected):
    assert rules.expected_cents(value, probability) == expected


@pytest.mark.parametrize("stage", rules.STAGE_IDS)
def test_P11_late_means_open_and_before_today(stage):
    assert rules.is_late(stage, YESTERDAY, TODAY) is (stage not in ("won", "lost"))
    assert not rules.is_late(stage, TODAY, TODAY)
    assert not rules.is_late(stage, TOMORROW, TODAY)


def test_A8_overdue_is_before_today_and_upcoming_is_today_or_later():
    assert rules.is_overdue(YESTERDAY, False, TODAY) and not rules.is_upcoming(YESTERDAY, False, TODAY)
    for day in (TODAY, TOMORROW, TODAY + timedelta(days=900)):
        assert rules.is_upcoming(day, False, TODAY) and not rules.is_overdue(day, False, TODAY)


def test_A8_done_or_dateless_activities_are_not_follow_ups():
    for check in (rules.is_overdue, rules.is_upcoming):
        assert not any(check(day, True, TODAY) for day in (YESTERDAY, TODAY, TOMORROW))
        assert not check(None, False, TODAY)


def test_B3_furthest_stage():
    assert rules.furthest_on_create("lost") == "new"
    assert rules.furthest_on_create("proposal") == "proposal"
    assert rules.furthest_after_move("proposal", "new") == "proposal"
    assert rules.furthest_after_move("proposal", "won") == "won"
    assert rules.furthest_after_move("proposal", "lost") == "proposal"


def test_B1_last_twelve_months_cross_the_year():
    months = rules.last_twelve_months(date(2026, 2, 28))
    assert (months[0], months[9], months[10], months[-1], len(months)) == ("2025-03", "2025-12", "2026-01", "2026-02", 12)
    assert rules.last_twelve_months(date(2026, 12, 31))[0] == "2026-01"


def test_S7_today_is_the_local_date(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TODAY")
    assert config.today() == date.today()
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2024-02-29")
    assert config.today() == date(2024, 2, 29) == config.now().date()
    assert config.now().second == 0
