from collections import Counter, defaultdict
from datetime import date, timedelta

import pytest
from sqlalchemy import select

from backend import rules, seed
from backend.services import dashboard, pipeline
from backend.tables import activities, contacts, deals, organizations

DAYS = [date(2026, 1, 1), date(2028, 2, 29), date(2026, 7, 31), date(2026, 12, 22)]


@pytest.fixture(params=DAYS, ids=str)
def loaded(request, conn):
    seed.fill(conn, request.param)
    return conn, request.param


def rows(conn, table):
    return conn.execute(select(table)).all()


def test_S3_counts(loaded):
    conn, today = loaded
    assert len(rows(conn, organizations)) == 25
    assert len({row.industry for row in rows(conn, organizations)}) >= 8
    people = rows(conn, contacts)
    statuses = Counter(person.status for person in people)
    assert len(people) == 80 and all(statuses[status] >= 16 for status in rules.CONTACT_STATUSES)
    assert [p.status for p in people if p.organization_id is None] == ["lead"] * 10
    stages = Counter(deal.stage for deal in rows(conn, deals))
    assert (stages.total(), stages["won"], stages["lost"]) == (60, 18, 10)
    assert all(stages[stage] >= 5 for stage in rules.OPEN_STAGES)
    logged = [row for row in rows(conn, activities) if row.kind != "stage_change"]
    assert 180 <= len(logged) <= 240


def test_S3_dashboard_and_board_have_something_to_show(loaded):
    conn, today = loaded
    figures = dashboard.get_dashboard(conn, today)
    assert (len(figures["overdue"]), len(figures["upcoming"]), figures["open"]["late_count"]) == (8, 10, 5)
    assert figures["deals_won"] == 18
    # On the first of a month, nothing can have been won in it yet
    assert all(month["count"] for month in figures["months"][:-1])
    assert all(column["count"] for column in pipeline.get_pipeline(conn, today)["columns"])


def test_S3_deals_follow_the_rules(loaded):
    conn, today = loaded
    people = {person.id: person for person in rows(conn, contacts)}
    by_hand = 0
    for deal in rows(conn, deals):
        assert 2_000_00 <= deal.value_cents <= 150_000_00
        contact = people[deal.main_contact_id]
        assert contact.organization_id == deal.organization_id
        if deal.stage == "won":
            assert contact.status == "customer"
        by_hand += deal.probability != rules.usual_probability(deal.stage)
        if not rules.is_open(deal.stage):
            assert today - timedelta(days=366) <= deal.close_date < today
    assert by_hand == 3


def test_S3_histories_lead_to_each_deals_stage(loaded):
    conn, _ = loaded
    history = defaultdict(list)
    for row in rows(conn, activities):
        if row.kind == "stage_change":
            history[row.deal_id].append(row)
    reasons = 0
    for deal in rows(conn, deals):
        stage, furthest, when = "new", "new", deal.created_at
        for entry in sorted(history[deal.id], key=lambda row: row.occurred_at):
            assert entry.from_stage == stage and entry.occurred_at > when
            stage, when = entry.to_stage, entry.occurred_at
            furthest = rules.furthest_after_move(furthest, stage)
            reasons += entry.lost_reason is not None
        assert (stage, furthest) == (deal.stage, deal.furthest_stage)
        if deal.stage in ("won", "lost"):
            assert when.date() == deal.close_date
    assert 0 < reasons < 10


def test_S3_nothing_that_happened_is_in_the_future(loaded):
    conn, today = loaded
    created = {deal.id: deal.created_at.date() for deal in rows(conn, deals)}
    for table in (organizations, contacts, deals, activities):
        assert all(row.created_at.date() < today and row.updated_at.date() < today for row in rows(conn, table))
    for row in rows(conn, activities):
        assert row.occurred_at.date() < today
        if row.deal_id:
            assert row.occurred_at.date() >= created[row.deal_id]


def test_S3_the_same_day_gives_the_same_data():
    first, second = seed.Sample(DAYS[-1]), seed.Sample(DAYS[-1])
    assert (first.deals, first.activities, first.contacts) == (second.deals, second.activities, second.contacts)
