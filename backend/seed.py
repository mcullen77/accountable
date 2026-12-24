"""Builds the sample data for a given day.

The lists and the random seed are fixed, so the same day always gives the same data. Everything
that has already happened is dated yesterday or earlier; only close dates of open deals and
follow-ups are in the future.
"""

import random
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert, select

from backend import rules
from backend import sample_data as sample
from backend.fields import CENTS_PER_DOLLAR
from backend.tables import activities, contacts, deals, organizations

RANDOM_SEED = 2026
# The rest are leads with no organization
CONTACTS_WITH_ORGANIZATION = 70

# Ranges of days, from the fewest to the most
ORGANIZATION_AGE = (700, 900)
CONTACT_AGE = (600, 690)
CONTACT_ACTIVITY_AGE = (1, 240)
SINCE_LAST_MOVE = (1, 25)
BETWEEN_MOVES = (6, 21)
FOLLOW_UP_NOTICE = (2, 8)
DAY_OF_FIRST_WIN = (2, 12)

BETWEEN_WINS = 14
DONE_FOLLOW_UP_AFTER = timedelta(days=5)
# One deal in this many starts with a follow-up that is done
DEALS_PER_DONE_FOLLOW_UP = 4

WORKING_HOURS = (8, 16)
MINUTES = range(0, 60, 5)

DEAL_TEXTS = [("call", sample.DEAL_CALLS), ("email", sample.DEAL_EMAILS), ("note", sample.DEAL_NOTES)]
CONTACT_TEXTS = [("call", sample.CONTACT_CALLS), ("email", sample.CONTACT_EMAILS), ("note", sample.CONTACT_NOTES)]
ACTIVITIES_PER_DEAL = [1, 2, 2, 3]


@dataclass(frozen=True)
class SampleDeal:
    """One line of the sample lists, with its dates worked out."""

    name: str
    organization: int
    value: int
    stage: str
    close: date
    furthest: str
    reason: str | None = None

    @property
    def path(self) -> list[str]:
        """Every stage it has been in."""
        reached = rules.FUNNEL_STAGES[: rules.FUNNEL_STAGES.index(self.furthest) + 1]
        return [*reached, "lost"] if self.stage == "lost" else list(reached)


def fill(conn: Connection, today: date) -> None:
    """Insert the sample data into empty tables."""
    Sample(today).insert(conn)
    check(conn)


class Sample:
    def __init__(self, today: date):
        self.today = today
        self.yesterday = today - timedelta(days=1)
        self.random = random.Random(RANDOM_SEED)
        self.organizations = self._organizations()
        self.contacts = self._contacts()
        self.deals: list[dict] = []
        self.activities: list[dict] = []
        self._add_deals()
        self._number_columns()
        self._add_follow_ups()
        self._add_contact_activities()

    def insert(self, conn: Connection) -> None:
        self.activities.sort(key=lambda activity: activity["occurred_at"])
        conn.execute(insert(organizations), self.organizations)
        conn.execute(insert(contacts), self.contacts)
        conn.execute(insert(deals), self.deals)
        conn.execute(insert(activities), self.activities)

    def _days(self, fewest_and_most: tuple[int, int]) -> timedelta:
        return timedelta(days=self.random.randint(*fewest_and_most))

    def _at(self, day: date) -> datetime:
        """A time in the working day."""
        return datetime.combine(day, time(self.random.randint(*WORKING_HOURS), self.random.choice(MINUTES)))

    def _ago(self, fewest_and_most: tuple[int, int]) -> datetime:
        return self._at(self.today - self._days(fewest_and_most))

    def _organizations(self) -> list[dict]:
        rows = []
        for number, (name, industry, website, notes) in enumerate(sample.ORGANIZATIONS, start=1):
            details = {"name": name, "industry": industry, "website": f"https://{website}", "notes": notes}
            rows.append({"id": number} | details | _stamps(self._ago(ORGANIZATION_AGE)))
        return rows

    def _contacts(self) -> list[dict]:
        """80 people. The first at each organization is the one its deals start with."""
        names = zip(sample.FIRST_NAMES, sample.LAST_NAMES, strict=True)
        return [
            {"id": number + 1, "name": f"{first} {last}"} | _contact_details(number) | _stamps(self._ago(CONTACT_AGE))
            for number, (first, last) in enumerate(names)
        ]

    def _add_deals(self) -> None:
        closed = iter(self._won_dates())
        for name, organization, value in sample.WON:
            self._add_deal(SampleDeal(name, organization, value, "won", next(closed), "won"))
        for name, organization, value, days, furthest, reason in sample.LOST:
            closed_on = self.today - timedelta(days=days)
            self._add_deal(SampleDeal(name, organization, value, "lost", closed_on, furthest, reason))
        for name, organization, value, stage, days in sample.OPEN:
            closes_on = self.today + timedelta(days=days)
            self._add_deal(SampleDeal(name, organization, value, stage, closes_on, stage))

    def _won_dates(self) -> list[date]:
        """Dates in each of the last 12 months, none later than yesterday."""
        dates = []
        for month, count in zip(rules.last_twelve_months(self.today), sample.WON_PER_MONTH, strict=True):
            first = date.fromisoformat(f"{month}-01")
            for turn in range(count):
                day = first + self._days(DAY_OF_FIRST_WIN) + timedelta(days=BETWEEN_WINS * turn)
                dates.append(min(day, self.yesterday))
        return sorted(dates)

    def _add_deal(self, plan: SampleDeal) -> None:
        contact = self._main_contact(plan)
        days = self._move_days(plan)
        times = [self._at(day) for day in days]
        deal = {
            "id": len(self.deals) + 1,
            "name": plan.name,
            "organization_id": plan.organization + 1,
            "main_contact_id": contact["id"],
            "stage": plan.stage,
            "value_cents": plan.value * CENTS_PER_DOLLAR,
            "probability": sample.BY_HAND.get(plan.name, rules.usual_probability(plan.stage)),
            "close_date": plan.close,
            "furthest_stage": plan.furthest,
            "created_at": times[0],
            "updated_at": times[-1],
        }
        self.deals.append(deal)
        self.activities += [change | {"deal_id": deal["id"]} for change in _stage_changes(plan, times)]
        self._add_deal_activities(deal, days)

    def _move_days(self, plan: SampleDeal) -> list[date]:
        """The day the deal reached each stage, worked back from its last move."""
        last = self.today - self._days(SINCE_LAST_MOVE) if rules.is_open(plan.stage) else plan.close
        days = [last]
        for _ in plan.path[1:]:
            days.insert(0, days[0] - self._days(BETWEEN_MOVES))
        return days

    def _main_contact(self, plan: SampleDeal) -> dict:
        """Customers for won deals. Other deals are shared among the organization's contacts."""
        people = [person for person in self.contacts if person["organization_id"] == plan.organization + 1]
        return people[0] if plan.stage == "won" else people[len(plan.name) % len(people)]

    def _contact_of(self, deal: dict) -> dict:
        return self.contacts[deal["main_contact_id"] - 1]

    def _add_deal_activities(self, deal: dict, days: list[date]) -> None:
        first, last = days[0], min(days[-1], self.yesterday)
        span = max((last - first).days, 0)
        for turn in range(self.random.choice(ACTIVITIES_PER_DEAL)):
            kind, texts = self.random.choice(DEAL_TEXTS)
            when = self._at(first + self._days((0, span)))
            text = _about(self.random.choice(texts), self._contact_of(deal))
            row = _activity(when, kind, deal_id=deal["id"], description=text)
            if turn == 0 and deal["id"] % DEALS_PER_DONE_FOLLOW_UP == 0:
                row |= {"follow_up_date": when.date() + DONE_FOLLOW_UP_AFTER, "done": True}
            self.activities.append(row)

    def _add_follow_ups(self) -> None:
        deal_named = {deal["name"]: deal for deal in self.deals}
        leads = iter([person for person in self.contacts if person["organization_id"] is None])
        for kind, deal_name, text, days in sample.FOLLOW_UPS:
            due = self.today + timedelta(days=days)
            when = self._at(min(due, self.today) - self._days(FOLLOW_UP_NOTICE))
            if deal_name:
                deal = deal_named[deal_name]
                contact, link = self._contact_of(deal), {"deal_id": deal["id"]}
                when = max(when, deal["created_at"])
            else:
                contact = next(leads)
                link = {"contact_id": contact["id"]}
            row = _activity(when, kind, description=_about(text, contact), **link)
            self.activities.append(row | {"follow_up_date": due})

    def _add_contact_activities(self) -> None:
        for contact in self.contacts:
            kind, texts = self.random.choice(CONTACT_TEXTS)
            when = self._ago(CONTACT_ACTIVITY_AGE)
            text = _about(self.random.choice(texts), contact)
            self.activities.append(_activity(when, kind, contact_id=contact["id"], description=text))

    def _number_columns(self) -> None:
        """Open columns start with the deal closing soonest, Won and Lost with the latest closed."""
        for stage in rules.STAGE_IDS:
            column = [deal for deal in self.deals if deal["stage"] == stage]
            column.sort(key=lambda deal: deal["close_date"], reverse=not rules.is_open(stage))
            for position, deal in enumerate(column):
                deal["position"] = position


def _contact_details(number: int) -> dict:
    """The numbers only spread people out, so that the list looks natural."""
    has_organization = number < CONTACTS_WITH_ORGANIZATION
    organization = number % len(sample.ORGANIZATIONS)
    website = sample.ORGANIZATIONS[organization][2] if has_organization else "mail.example"
    titles = sample.JOB_TITLES if has_organization else sample.LONE_TITLES
    return {
        "email": f"{sample.FIRST_NAMES[number]}.{sample.LAST_NAMES[number]}@{website}".lower(),
        "phone": f"(555) 010-{1000 + number * 37 % 9000:04}",
        "job_title": titles[number * 7 % len(titles)],
        "organization_id": organization + 1 if has_organization else None,
        "status": _status(number) if has_organization else "lead",
    }


def _status(number: int) -> str:
    """The first contact at an organization that has bought something is a customer. The rest are a mixture."""
    has_bought = number in {organization for _, organization, _ in sample.WON}
    if has_bought:
        return "customer"
    return sample.OTHER_STATUSES[number % len(sample.OTHER_STATUSES)]


def _stage_changes(plan: SampleDeal, times: list[datetime]) -> list[dict]:
    path = plan.path
    return [
        _activity(when, "stage_change", from_stage=before, to_stage=after)
        | {"lost_reason": plan.reason if after == "lost" else None}
        for when, before, after in zip(times[1:], path, path[1:], strict=False)
    ]


def _stamps(when: datetime) -> dict:
    return {"created_at": when, "updated_at": when}


def _about(text: str, contact: dict) -> str:
    return text.format(name=contact["name"].split()[0])


def _activity(when: datetime, kind: str, **values) -> dict:
    empty = dict.fromkeys(
        ("contact_id", "deal_id", "description", "follow_up_date", "from_stage", "to_stage", "lost_reason")
    )
    return empty | {"kind": kind, "occurred_at": when, "done": False} | _stamps(when) | values


def check(conn: Connection) -> None:
    """Stop if the sample data breaks the business rules."""
    works_at = dict(conn.execute(select(contacts.c.id, contacts.c.organization_id)).all())
    for deal in conn.execute(select(deals)):
        if works_at[deal.main_contact_id] != deal.organization_id:
            raise ValueError(f"{deal.name}: the main contact belongs to another organization")
        if deal.name not in sample.BY_HAND and deal.probability != rules.usual_probability(deal.stage):
            raise ValueError(f"{deal.name}: the probability doesn't match the stage")
