from datetime import date, datetime, timedelta

import pytest

from backend.services import dashboard, deals
from backend.services.deals import Move
from backend.tests.conftest import NOW, TODAY, now

EARLIER = NOW - timedelta(days=30)


def test_B1_twelve_months_across_a_year_end(conn, make):
    organization = make.organization()

    won = [
        ("too old", date(2025, 2, 28), 1_00),
        ("first", date(2025, 3, 1), 200_00),
        ("a", date(2025, 12, 31), 300_00),
        ("b", date(2025, 12, 1), 50_00),
        ("this month", date(2026, 2, 28), 400_00),
        ("next month", date(2026, 3, 1), 9_00),
    ]
    for name, day, value_cents in won:
        make.deal(name, organization, stage="won", close_date=day, value_cents=value_cents)
    make.deal("lost", organization, stage="lost", close_date=date(2026, 2, 1))
    figures = dashboard.get_dashboard(conn, date(2026, 2, 28))
    months = {month["month"]: (month["revenue_cents"], month["count"]) for month in figures["months"]}
    assert next(iter(months)) == "2025-03" and list(months)[-1] == "2026-02" and len(months) == 12
    assert (months["2025-03"], months["2025-12"], months["2026-02"]) == ((20000, 1), (35000, 2), (40000, 1))
    assert months["2026-01"] == (0, 0)
    assert (figures["revenue_won_cents"], figures["deals_won"]) == (95000, 4)


def test_B2_open_pipeline_and_expected_revenue(conn, make):
    organization = make.organization()
    make.deal("A", organization, value_cents=100_00)
    yesterday = TODAY - timedelta(days=1)
    make.at(EARLIER).deal("B", organization, stage="negotiation", value_cents=200_00, close_date=yesterday)
    make.deal("C", organization, stage="negotiation", value_cents=300_00, probability=50)
    make.deal("W", organization, stage="won")
    make.deal("L", organization, stage="lost", close_date=date(2026, 1, 1))
    figures = dashboard.get_dashboard(conn, TODAY)
    assert figures["open"] == {"count": 3, "value_cents": 60000, "expected_cents": 30000, "late_count": 1}
    stages = {step.pop("stage"): step for step in figures["stages"]}
    assert list(stages) == ["new", "qualified", "proposal", "negotiation"]
    assert stages["negotiation"] == {"count": 2, "value_cents": 50000, "expected_cents": 29000, "late_count": 1}
    assert stages["proposal"] == {"count": 0, "value_cents": 0, "expected_cents": 0, "late_count": 0}


def test_B3_the_funnel_counts_the_furthest_stage(conn, make):
    organization = make.organization()

    def deal(name, *path):
        then = datetime(2020, 1, 1)
        made = make.at(then).deal(name, organization, stage=path[0], value_cents=100_00, close_date=then.date())
        for stage in path[1:]:
            deals.move_deal(now(conn), Move(made, stage))

    deal("won", "new", "won")
    deal("lost after proposal", "new", "proposal", "lost")
    deal("reopened", "negotiation", "won", "qualified")
    deal("created as lost", "lost")
    deal("created in proposal", "proposal")
    funnel = dashboard.get_dashboard(conn, TODAY)["funnel"]
    assert [step["count"] for step in funnel] == [5, 4, 4, 2, 2]
    assert [step["value_cents"] for step in funnel] == [50000, 40000, 40000, 20000, 20000]
    assert [step["percent"] for step in funnel] == [100, 80, 80, 40, 40]


def test_B3_the_funnel_never_widens(client):
    values = [step["value_cents"] for step in client.get("/api/dashboard").json()["funnel"]]
    assert values == sorted(values, reverse=True) and len(values) == 5


def test_B3_an_empty_database_has_empty_figures(conn):
    figures = dashboard.get_dashboard(conn, TODAY)
    assert {step["percent"] for step in figures["funnel"]} == {0}
    assert figures["revenue_won_cents"] == 0 and len(figures["months"]) == 12


def test_B4_follow_up_order(conn, make):
    contact = make.contact()
    for days in (3, -1, 0, -9, 400):
        due = TODAY + timedelta(days=days)
        make.at(EARLIER).activity(contact_id=contact, description=str(days), follow_up_date=due)
    make.activity(contact_id=contact, description="done", follow_up_date=TODAY, done=True)
    figures = dashboard.get_dashboard(conn, TODAY)
    assert [item["description"] for item in figures["overdue"]] == ["-9", "-1"]
    assert [item["description"] for item in figures["upcoming"]] == ["0", "3", "400"]


def test_B4_the_fifteen_latest_activities(conn, make):
    contact, deal = make.contact(), make.deal()
    for days in range(20):
        make.activity(contact_id=contact, description=str(days), occurred_at=NOW - timedelta(days=days + 1))
    deals.move_deal(now(conn), Move(deal, "won"))
    recent = dashboard.get_dashboard(conn, TODAY)["recent"]
    assert [item["description"] for item in recent] == [None, *map(str, range(14))]


@pytest.mark.parametrize("days,count", [(-1, 1), (0, 0)])
def test_A8_P11_sidebar_counts(conn, make, days, count):
    organization = make.organization()
    day = TODAY + timedelta(days=days)
    make.at(EARLIER).deal(organization_id=organization, close_date=day)
    make.at(EARLIER).activity(contact_id=make.contact(), follow_up_date=day)
    assert dashboard.get_counts(conn, TODAY) == {
        "overdue_follow_ups": count, "late_deals": count, "deals": 1, "organizations": 1, "contacts": 1
    }  # fmt: skip
