"""The kinds of value the API accepts, and the message for each mistake."""

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated, Any, Literal, get_args

from pydantic import BeforeValidator, Field
from pydantic_core import PydanticCustomError

StageId = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
LoggedKind = Literal["note", "call", "email"]

MAX_ID = 2**63 - 1
CENTS_PER_DOLLAR = 100
MAX_VALUE_CENTS = 1_000_000_000 * CENTS_PER_DOLLAR
MAX_PROBABILITY = 100

# The longest text each field takes, in characters. The forms use the same: see frontend/src/lib/schemas.ts
NAME_LENGTH = 200
EMAIL_LENGTH = 254
WEBSITE_LENGTH = 500
INDUSTRY_LENGTH = 100
PHONE_LENGTH = 50
JOB_TITLE_LENGTH = 200
LOST_REASON_LENGTH = 500
LONG_TEXT_LENGTH = 5000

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


@dataclass(frozen=True)
class WholeNumber:
    """The numbers a field takes, and what to say about others. Without "missing", it can be left out."""

    low: int
    high: int
    wrong: str
    too_big: str | None = None
    missing: str | None = None

    def check(self, value: Any) -> int | None:
        if value is None:
            if self.missing:
                raise problem(self.missing)
            return None
        # In Python, True and False are whole numbers too
        if isinstance(value, bool) or not isinstance(value, int) or value < self.low:
            raise problem(self.wrong)
        if value > self.high:
            raise problem(self.too_big or self.wrong)
        return value


def _whole_dollars(value: int) -> int:
    if value % CENTS_PER_DOLLAR:
        raise problem("Enter a whole number of dollars")
    return value


def _choice(options: tuple[str, ...], message: str) -> BeforeValidator:
    def check(value: Any) -> str:
        if value not in options:
            raise problem(message)
        return value

    return BeforeValidator(check)


def _parsed(parse: Callable[[str], Any], message: str) -> BeforeValidator:
    def check(value: Any) -> Any:
        if value is None:
            return None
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


def needed() -> Any:
    """A field whose own check says what is wrong when it is left out."""
    return Field(default=None, validate_default=True, description="Required")


# BeforeValidators run from the last to the first
Name = Annotated[str, _text(NAME_LENGTH, "Enter a name")]
Description = Annotated[str, _text(LONG_TEXT_LENGTH, "Enter a description")]
Email = Annotated[str | None, BeforeValidator(_email), _text(EMAIL_LENGTH)]
Website = Annotated[str | None, BeforeValidator(_website), _text(WEBSITE_LENGTH)]
Industry = Annotated[str | None, _text(INDUSTRY_LENGTH)]
Phone = Annotated[str | None, _text(PHONE_LENGTH)]
JobTitle = Annotated[str | None, _text(JOB_TITLE_LENGTH)]
LostReason = Annotated[str | None, _text(LOST_REASON_LENGTH)]
Notes = Annotated[str | None, _text(LONG_TEXT_LENGTH)]
OptionalId = Annotated[int | None, BeforeValidator(WholeNumber(1, MAX_ID, "Choose one from the list").check)]
OrganizationId = Annotated[
    int,
    BeforeValidator(WholeNumber(1, MAX_ID, "Choose an organization", missing="Choose an organization").check),
]
ValueCents = Annotated[
    int,
    BeforeValidator(_whole_dollars),
    BeforeValidator(
        WholeNumber(
            0,
            MAX_VALUE_CENTS,
            wrong="Enter a value of 0 or more",
            too_big="Enter a value of $1 billion or less",
            missing="Enter a value",
        ).check
    ),
]
Probability = Annotated[
    int | None, BeforeValidator(WholeNumber(0, MAX_PROBABILITY, "Enter a probability from 0 to 100").check)
]
Stage = Annotated[StageId, _choice(get_args(StageId), "Choose a stage")]
ContactStatus = Annotated[Status, _choice(get_args(Status), "Choose a status")]
Kind = Annotated[LoggedKind, _choice(get_args(LoggedKind), "Choose note, call or email")]
OptionalDate = Annotated[date | None, _parsed(_date, "Enter a valid date")]
OptionalTime = Annotated[datetime | None, _parsed(_local_minute, "Enter a valid date and time")]
