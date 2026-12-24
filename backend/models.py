"""What the API accepts and returns. The checks on each field are in fields.py."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from backend.fields import (
    INDUSTRY_LENGTH,
    JOB_TITLE_LENGTH,
    LONG_TEXT_LENGTH,
    LOST_REASON_LENGTH,
    PHONE_LENGTH,
    ContactStatus,
    Description,
    Email,
    Kind,
    Name,
    OptionalDate,
    OptionalId,
    OptionalTime,
    OrganizationId,
    Probability,
    Stage,
    StageId,
    Status,
    ValueCents,
    Website,
    needed,
    optional_text,
)


def example(body: dict) -> ConfigDict:
    """What the API's documentation page fills in to try a request."""
    return ConfigDict(json_schema_extra={"examples": [body]})


class Problem(BaseModel):
    """Why a request was refused."""

    detail: str


class FieldProblems(Problem):
    """Why a request was refused, with a message for each field that is wrong."""

    errors: dict[str, str]


class OrganizationIn(BaseModel):
    model_config = example({"name": "Acme", "website": "acme.example", "industry": "Retail", "notes": "Met at the trade fair"})

    name: Name = needed()
    website: Website = None
    industry: optional_text(INDUSTRY_LENGTH) = None
    notes: optional_text(LONG_TEXT_LENGTH) = None


class ContactIn(BaseModel):
    model_config = example({"name": "Sam Patel", "email": "sam@acme.example", "job_title": "Buyer", "status": "lead"})

    name: Name = needed()
    email: Email = None
    phone: optional_text(PHONE_LENGTH) = None
    job_title: optional_text(JOB_TITLE_LENGTH) = None
    organization_id: OptionalId = None
    status: ContactStatus = "lead"


class DealIn(BaseModel):
    """Leaving out the probability or close date gives the stage's default, if the stage changes."""

    model_config = example({"name": "Spring order", "organization_id": 1, "value_cents": 1_250_000, "close_date": "2099-01-31"})

    name: Name = needed()
    organization_id: OrganizationId = needed()
    main_contact_id: OptionalId = None
    stage: Stage = "new"
    value_cents: ValueCents = needed()
    probability: Probability = None
    close_date: OptionalDate = None
    lost_reason: optional_text(LOST_REASON_LENGTH) = None


class MoveIn(BaseModel):
    model_config = example({"stage": "proposal"})

    stage: Stage = needed()
    before_deal_id: OptionalId = None
    lost_reason: optional_text(LOST_REASON_LENGTH) = None


class ActivityChange(BaseModel):
    model_config = example({"kind": "call", "description": "Agreed the next steps"})

    kind: Kind = needed()
    description: Description = needed()
    occurred_at: OptionalTime = None
    follow_up_date: OptionalDate = None
    done: bool = False


class ActivityIn(ActivityChange):
    model_config = example({"kind": "call", "description": "Agreed the next steps", "contact_id": 1})

    contact_id: OptionalId = None
    deal_id: OptionalId = None


class DoneIn(BaseModel):
    model_config = example({"done": True})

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
