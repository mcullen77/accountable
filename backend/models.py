"""What the API accepts and returns."""

import re
from collections.abc import Callable
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, BeforeValidator, Field
from pydantic_core import PydanticCustomError

StageId = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
LoggedKind = Literal["note", "call", "email"]

MAX_ID = 2**63 - 1
MAX_VALUE_CENTS = 1_000_000_000 * 100

# The same pattern as Zod's email check, so the form and the API agree
EMAIL = re.compile(
    r"(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}", re.ASCII
)
# http or https only, so a link can never run code
WEBSITE = re.compile(r"https?://([^\W_]([\w-]*[^\W_])?\.)+[^\W\d_][\w-]*[^\W_](:\d{1,5})?([/?#]\S*)?", re.IGNORECASE)
OTHER_SCHEME = re.compile(r"(?!https?://)([a-z][a-z0-9+-]*:(?!\d)|[a-z][a-z0-9+.-]*://)", re.IGNORECASE)


def problem(message: str) -> PydanticCustomError:
    return PydanticCustomError("field", "{message}", {"message": message})


def _text(maximum: int, required: str | None = None) -> BeforeValidator:
    """Trim text and treat empty text as missing. "required" is the message when it is missing."""

    def check(value: Any) -> str | None:
        if value is not None and not isinstance(value, str):
            raise problem("Enter text")
        value = (value or "").strip()
        if not value and required:
            raise problem(required)
        if len(value) > maximum:
            raise problem(f"Use {maximum:,} characters or fewer")
        return value or None

    return BeforeValidator(check)


def _email(value: str | None) -> str | None:
    if value is not None and not EMAIL.fullmatch(value):
        raise problem("Enter a valid email, like sam@example.com")
    return value


def _website(value: str | None) -> str | None:
    if value is None:
        return None
    if not re.match(r"https?://", value, re.IGNORECASE) and not OTHER_SCHEME.match(value):
        value = f"https://{value}"
    if not WEBSITE.fullmatch(value):
        raise problem("Enter a valid website, like example.com")
    return value


def _whole(low: int, high: int, missing: str | None, wrong: str, too_big: str | None = None) -> BeforeValidator:
    def check(value: Any) -> int | None:
        if value is None:
            if missing:
                raise problem(missing)
            return None
        if isinstance(value, bool) or not isinstance(value, int) or value < low:
            raise problem(wrong)
        if value > high:
            raise problem(too_big or wrong)
        return value

    return BeforeValidator(check)


def _whole_dollars(value: int) -> int:
    if value % 100:
        raise problem("Enter a whole number of dollars")
    return value


def _choice(options: tuple[str, ...], message: str) -> BeforeValidator:
    def check(value: Any) -> str:
        if value not in options:
            raise problem(message)
        return value

    return BeforeValidator(check)


def _parsed(parse: Callable[[str], Any], kind: type, message: str) -> BeforeValidator:
    def check(value: Any) -> Any:
        if value is None or type(value) is kind:
            return value
        try:
            return parse(value)
        except (TypeError, ValueError, OverflowError, OSError):
            raise problem(message) from None

    return BeforeValidator(check)


def _date(value: str) -> date:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError
    return date.fromisoformat(value)


def _local_minute(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo:
        parsed = parsed.astimezone().replace(tzinfo=None)
    return parsed.replace(second=0, microsecond=0)


def _needed(default: Any = None) -> Any:
    """A field whose own check says what is wrong when it is left out."""
    return Field(default=default, validate_default=True)


# BeforeValidators run from the last to the first
def _optional_text(maximum: int):
    return Annotated[str | None, _text(maximum)]


Name = Annotated[str, _text(200, "Enter a name")]
Email = Annotated[str | None, BeforeValidator(_email), _text(254)]
Website = Annotated[str | None, BeforeValidator(_website), _text(500)]
OptionalId = Annotated[int | None, _whole(1, MAX_ID, None, "Choose one from the list")]
OrganizationId = Annotated[int, _whole(1, MAX_ID, "Choose an organization", "Choose an organization")]
ValueCents = Annotated[
    int,
    BeforeValidator(_whole_dollars),
    _whole(0, MAX_VALUE_CENTS, "Enter a value", "Enter a value of 0 or more", "Enter a value of $1 billion or less"),
]
Probability = Annotated[int | None, _whole(0, 100, None, "Enter a probability from 0 to 100")]
Stage = Annotated[
    StageId, _choice(("new", "qualified", "proposal", "negotiation", "won", "lost"), "Choose a stage")
]
OptionalDate = Annotated[date | None, _parsed(_date, date, "Enter a valid date")]
OptionalTime = Annotated[datetime | None, _parsed(_local_minute, datetime, "Enter a valid date and time")]


class OrganizationIn(BaseModel):
    name: Name = _needed()
    website: Website = None
    industry: _optional_text(100) = None
    notes: _optional_text(5000) = None


class ContactIn(BaseModel):
    name: Name = _needed()
    email: Email = None
    phone: _optional_text(50) = None
    job_title: _optional_text(200) = None
    organization_id: OptionalId = None
    status: Annotated[Status, _choice(("lead", "qualified", "customer"), "Choose a status")] = "lead"


class DealIn(BaseModel):
    """Leaving out the probability or close date gives the stage's default, if the stage changes."""

    name: Name = _needed()
    organization_id: OrganizationId = _needed()
    main_contact_id: OptionalId = None
    stage: Stage = "new"
    value_cents: ValueCents = _needed()
    probability: Probability = None
    close_date: OptionalDate = None
    lost_reason: _optional_text(500) = None


class MoveIn(BaseModel):
    stage: Stage = _needed()
    before_deal_id: OptionalId = None
    lost_reason: _optional_text(500) = None


class ActivityChange(BaseModel):
    kind: Annotated[LoggedKind, _choice(("note", "call", "email"), "Choose note, call or email")] = _needed()
    description: Annotated[str, _text(5000, "Enter a description")] = _needed()
    occurred_at: OptionalTime = None
    follow_up_date: OptionalDate = None
    done: bool = False


class ActivityIn(ActivityChange):
    contact_id: OptionalId = None
    deal_id: OptionalId = None


class DoneIn(BaseModel):
    done: bool


class DealOut(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int | None
    main_contact_name: str | None
    stage: StageId
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date
    position: int
    furthest_stage: StageId


class DealDetail(DealOut):
    lost_reason: str | None


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    main_deal_count: int


class ContactDetail(ContactOut):
    deals: list[DealOut]


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    open_deal_count: int
    open_value_cents: int


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ActivityOut(BaseModel):
    id: int
    kind: Literal["note", "call", "email", "stage_change"]
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    description: str | None
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: StageId | None
    to_stage: StageId | None
    lost_reason: str | None


class OrganizationImpact(BaseModel):
    contacts: int
    deals: int


class ContactImpact(BaseModel):
    deals: int
    activities: int


class DealImpact(BaseModel):
    activities: int
    stage_changes: int


class StageOut(BaseModel):
    id: StageId
    name: str
    probability: int
    open: bool


class Counts(BaseModel):
    overdue_follow_ups: int
    late_deals: int
    deals: int
    organizations: int
    contacts: int


class Meta(BaseModel):
    today: date
    stages: list[StageOut]
    counts: Counts


class Totals(BaseModel):
    count: int
    value_cents: int
    expected_cents: int


class PipelineColumn(Totals):
    stage: StageId
    deals: list[DealOut]


class Pipeline(BaseModel):
    columns: list[PipelineColumn]
    totals: Totals


class Month(BaseModel):
    month: str
    revenue_cents: int
    count: int


class OpenTotals(Totals):
    late_count: int


class StageTotals(OpenTotals):
    stage: StageId


class FunnelStep(BaseModel):
    stage: StageId
    count: int
    value_cents: int
    percent: int


class Dashboard(BaseModel):
    months: list[Month]
    revenue_won_cents: int
    deals_won: int
    open: OpenTotals
    stages: list[StageTotals]
    funnel: list[FunnelStep]
    overdue: list[ActivityOut]
    upcoming: list[ActivityOut]
    recent: list[ActivityOut]


class OrganizationHit(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactHit(BaseModel):
    id: int
    name: str
    status: Status
    organization_name: str | None


class DealHit(BaseModel):
    id: int
    name: str
    stage: StageId
    value_cents: int


class SearchResults(BaseModel):
    organizations: list[OrganizationHit]
    contacts: list[ContactHit]
    deals: list[DealHit]
