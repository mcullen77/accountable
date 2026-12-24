"""The four tables."""

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Table,
    Text,
)

from backend import rules

metadata = MetaData()


def _one_of(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(value) for value in values)})"


def _timestamps() -> list[Column]:
    return [Column("created_at", DateTime, nullable=False), Column("updated_at", DateTime, nullable=False)]


def _organization_id() -> Column:
    return Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL"), index=True)


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    _organization_id(),
    Column("status", Text, nullable=False),
    *_timestamps(),
    CheckConstraint(_one_of("status", rules.CONTACT_STATUSES), name="contact_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    _organization_id(),
    Column("main_contact_id", ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", Text, nullable=False),
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False),
    Column("furthest_stage", Text, nullable=False),
    *_timestamps(),
    CheckConstraint(_one_of("stage", rules.STAGE_IDS), name="deal_stage"),
    CheckConstraint(_one_of("furthest_stage", rules.FUNNEL_STAGES), name="deal_furthest_stage"),
    CheckConstraint("value_cents >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    Index("deals_by_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", Text, nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text),
    Column("occurred_at", DateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("from_stage", Text),
    Column("to_stage", Text),
    Column("lost_reason", Text),
    *_timestamps(),
    CheckConstraint(_one_of("kind", (*rules.LOGGED_KINDS, "stage_change")), name="activity_kind"),
    CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="activity_has_one_record"),
    CheckConstraint(
        "(kind = 'stage_change' AND deal_id IS NOT NULL AND from_stage IS NOT NULL AND to_stage IS NOT NULL"
        " AND follow_up_date IS NULL)"
        " OR (kind != 'stage_change' AND description IS NOT NULL AND from_stage IS NULL AND to_stage IS NULL)",
        name="activity_fields",
    ),
    CheckConstraint("lost_reason IS NULL OR to_stage = 'lost'", name="activity_lost_reason"),
)
