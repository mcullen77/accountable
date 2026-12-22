"""Pure business rules: no database and no clock."""

from dataclasses import dataclass
from datetime import date, timedelta


@dataclass(frozen=True)
class Stage:
    id: str
    name: str
    probability: int
    open: bool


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


def usual_probability(stage: str) -> int:
    return BY_ID[stage].probability


def is_open(stage: str) -> bool:
    return BY_ID[stage].open


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability. Values are whole dollars, so this is always exact."""
    return value_cents * probability // 100


def is_late(stage: str, close_date: date, today: date) -> bool:
    return is_open(stage) and close_date < today


def is_overdue(follow_up_date: date | None, done: bool, today: date) -> bool:
    return follow_up_date is not None and not done and follow_up_date < today


def is_upcoming(follow_up_date: date | None, done: bool, today: date) -> bool:
    return follow_up_date is not None and not done and follow_up_date >= today


def furthest_on_create(stage: str) -> str:
    return "new" if stage == "lost" else stage


def furthest_after_move(furthest: str, to_stage: str) -> str:
    if to_stage == "lost":
        return furthest
    return max(furthest, to_stage, key=FUNNEL_STAGES.index)


def reached(furthest: str, stage: str) -> bool:
    return FUNNEL_STAGES.index(furthest) >= FUNNEL_STAGES.index(stage)


def on_board(stage: str, close_date: date, today: date) -> bool:
    """Won and Lost deals leave the board 90 days after they close."""
    return is_open(stage) or close_date >= today - timedelta(days=BOARD_DAYS)


def last_twelve_months(today: date) -> list[str]:
    """The 12 calendar months ending with this one, oldest first, as YYYY-MM."""
    current = today.year * 12 + today.month - 1
    return [f"{month // 12:04}-{month % 12 + 1:02}" for month in range(current - 11, current + 1)]
