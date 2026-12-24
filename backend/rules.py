"""Pure business rules: no database and no clock."""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import TypedDict


@dataclass(frozen=True)
class Stage:
    id: str
    name: str
    probability: int
    open: bool


class Closing(TypedDict):
    """The parts of a deal that say whether it is late or on the board."""

    stage: str
    close_date: date


class FollowUp(TypedDict):
    """The parts of an activity that say whether something is still to do."""

    follow_up_date: date | None
    done: bool


STAGES = (
    Stage("new", "New", 10, True),
    Stage("qualified", "Qualified", 20, True),
    Stage("proposal", "Proposal", 40, True),
    Stage("negotiation", "Negotiation", 70, True),
    Stage("won", "Won", 100, False),
    Stage("lost", "Lost", 0, False),
)
BY_ID = {stage.id: stage for stage in STAGES}
STAGE_IDS = tuple(BY_ID)
OPEN_STAGES = tuple(stage.id for stage in STAGES if stage.open)
FUNNEL_STAGES = (*OPEN_STAGES, "won")

CONTACT_STATUSES = ("lead", "qualified", "customer")
LOGGED_KINDS = ("note", "call", "email")
BOARD_DAYS = 90
FULL_PERCENT = 100
MONTHS_IN_YEAR = 12


def usual_probability(stage: str) -> int:
    return BY_ID[stage].probability


def is_open(stage: str) -> bool:
    return BY_ID[stage].open


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability. Values are whole dollars, so this is always exact."""
    return value_cents * probability // FULL_PERCENT


def is_late(deal: Closing, today: date) -> bool:
    return is_open(deal["stage"]) and deal["close_date"] < today


def _still_due(activity: FollowUp) -> date | None:
    """When the follow-up is due, or None if there is nothing left to do."""
    return None if activity["done"] else activity["follow_up_date"]


def is_overdue(activity: FollowUp, today: date) -> bool:
    due = _still_due(activity)
    return due is not None and due < today


def is_upcoming(activity: FollowUp, today: date) -> bool:
    due = _still_due(activity)
    return due is not None and due >= today


def furthest_on_create(stage: str) -> str:
    return "new" if stage == "lost" else stage


def furthest_after_move(furthest: str, to_stage: str) -> str:
    if to_stage == "lost":
        return furthest
    return max(furthest, to_stage, key=FUNNEL_STAGES.index)


def reached(furthest: str, stage: str) -> bool:
    return FUNNEL_STAGES.index(furthest) >= FUNNEL_STAGES.index(stage)


def on_board(deal: Closing, today: date) -> bool:
    """Won and Lost deals leave the board 90 days after they close."""
    return is_open(deal["stage"]) or deal["close_date"] >= today - timedelta(days=BOARD_DAYS)


def last_twelve_months(today: date) -> list[str]:
    """The 12 calendar months ending with this one, oldest first, as YYYY-MM."""
    current = today.year * MONTHS_IN_YEAR + today.month - 1
    months = range(current - MONTHS_IN_YEAR + 1, current + 1)
    return [f"{month // MONTHS_IN_YEAR:04}-{month % MONTHS_IN_YEAR + 1:02}" for month in months]
