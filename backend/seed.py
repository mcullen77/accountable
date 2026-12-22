"""Builds the sample data for a given day.

The lists and the random seed are fixed, so the same day always gives the same data. Everything
that has already happened is dated yesterday or earlier; only close dates of open deals and
follow-ups are in the future.
"""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert, select

from backend import rules
from backend.tables import activities, contacts, deals, organizations

# name, industry, website, notes
ORGANIZATIONS = [
    ("Harbour & Finch", "Hospitality", "harbourfinch.example", "Runs six restaurants on the coast. Orders go through head office."),
    ("Northwell Clinics", "Healthcare", "northwellclinics.example", "Eleven clinics. Procurement meets on the first Tuesday of the month."),
    ("Tidewater Logistics", "Logistics", "tidewaterlog.example", "Fleet of 140 vehicles. Interested in anything that cuts idle time."),
    ("Brightloom Textiles", "Manufacturing", "brightloom.example", "Two mills. The plant shuts for maintenance each August."),
    ("Cedar Ridge College", "Education", "cedarridge.example", "Budget year starts in September. Needs three quotes over $25,000."),
    ("Pike Street Grocers", "Retail", "pikestreet.example", "Nineteen stores, with four more planned."),
    ("Solari Instruments", "Manufacturing", "solari.example", "Makes calibration equipment. Long approval process, but loyal once signed."),
    ("Kestrel Finance", "Finance", "kestrelfinance.example", "Security review needed before any new supplier."),
    ("Oakhaven Software", "Software", "oakhaven.example", "Growing quickly. Prefers yearly contracts paid up front."),
    ("Marlow Dental Group", "Healthcare", "marlowdental.example", "Twenty-two practices, each with its own budget."),
    ("Redfern Freight", "Logistics", "redfern.example", "Family business. Decisions come from the general manager."),
    ("Juniper Hotels", "Hospitality", "juniperhotels.example", "Group purchasing for nine hotels. Quiet season is January to March."),
    ("Copperline Tools", "Manufacturing", "copperline.example", "Moving to a larger warehouse next year."),
    ("Larkspur Books", "Retail", "larkspur.example", "Independent chain of seven shops."),
    ("Bluepeak Analytics", "Software", "bluepeak.example", "Referred by Oakhaven Software."),
    ("Granite State Credit Union", "Finance", "granitestatecu.example", "Board approval needed over $50,000."),
    ("Meadowbrook Schools", "Education", "meadowbrook.example", "District of fourteen schools. Installs happen in school holidays."),
    ("Ashford Pharmacy", "Healthcare", "ashfordpharmacy.example", "Met at the regional health fair."),
    ("Summit Outdoor", "Retail", "summitoutdoor.example", "Busiest from October to December, so avoid calls then."),
    ("Ironbridge Construction", "Construction", "ironbridge.example", "Works on several sites at once. Site managers place their own orders."),
    ("Lakeshore Properties", "Real estate", "lakeshoreproperties.example", "Manages 60 commercial buildings."),
    ("Verdant Foods", "Food and drink", "verdantfoods.example", "Wants suppliers with a sustainability policy."),
    ("Quillmark Legal", "Professional services", "quillmark.example", "Two offices. The office manager is the way in."),
    ("Fernhill Energy", "Energy", "fernhill.example", "Solar installer covering three states."),
    ("Westgate Couriers", "Logistics", "westgatecouriers.example", None),
]

FIRST_NAMES = (
    "Priya Tom Elena Yusuf Grace Daniel Ingrid Marcus Aisha Peter Rosa Hugh Mei Owen Sofia Ben Clara Leo "
    "Hannah Samir Julia Victor Naomi Patrick Leila Arjun Bethany Carlos Diana Emeka Fiona Gareth Helen Ivan "
    "Joanna Kofi Laura Miguel Nadia Oscar Paula Quentin Rachel Simon Tara Umar Vera Walter Xenia Yvonne Zoe "
    "Adam Bianca Conrad Dalia Edward Farah George Holly Isaac Jade Karim Lucy Martin Nina Oliver Petra Ravi "
    "Stella Theo Ursula Vincent Wendy Amir Brenda Callum Dora Ethan Freya Gina"
).split()
LAST_NAMES = (
    "Nair Okafor Marsh Demir Lin Reyes Solberg Bell Khan Novak Delgado Pemberton Tanaka Clarke Rossi Adeyemi "
    "Hughes Martin Weber Haddad Moreau Petrov Goldberg Byrne Farahani Mehta Lawson Mendoza Castellano Eze "
    "Drummond Price Sorensen Kovac Whitfield Mensah Bennett Torres Rahman Lindqvist Ferreira Doyle Abrams "
    "Fletcher Quinn Siddiqui Popova Jennings Markou Dubois Carver Sterling Romano Hale Aziz Thornton Nasser "
    "Whitaker Greer Friedman Coleman Bashir Harding Osborne Volkov Prescott Jansen Pillai Conti Barker "
    "Lindgren Moss Chambers Hosseini Tully Rowe Vance Kimura Holm Pratt"
).split()
JOB_TITLES = [
    "Operations director", "Head of procurement", "Finance manager", "Office manager", "General manager",
    "Buying manager", "IT manager", "Facilities manager", "Managing director", "Purchasing lead",
]  # fmt: skip
LONE_TITLES = ["Consultant", "Founder", "Independent buyer", "Architect", "Interim manager"]

# Won: name, organization, value in dollars. In the order they were won, oldest first.
WON = [
    ("Kitchen refit supply", 0, 28400), ("Ward furniture order", 1, 41200), ("Route planning rollout", 2, 36500),
    ("Loom maintenance plan", 3, 52800), ("Library shelving", 4, 18900), ("Store signage", 5, 33600),
    ("Calibration contract", 6, 47300), ("Branch security review", 7, 29500), ("Clinic opening kit", 9, 62400),
    ("Depot scanners", 2, 57900), ("Dye house upgrade", 3, 68300), ("Autumn stock contract", 5, 39400),
    ("Sensor supply, year 2", 6, 44700), ("Office expansion", 8, 73500), ("Imaging room fit-out", 1, 58200),
    ("Trailer tracking", 2, 81600), ("Uniform contract", 3, 49300), ("Data room setup", 7, 34900),
]  # fmt: skip
# How many were won in each of the last 12 months, oldest first
WON_PER_MONTH = [1, 1, 2, 1, 1, 2, 1, 1, 2, 2, 2, 2]

# Lost: name, organization, value, days since it was lost, furthest stage before that, reason
LOST = [
    ("Loyalty scheme", 5, 28700, 12, "proposal", "Chose their existing supplier"),
    ("Press line rebuild", 12, 92000, 37, "negotiation", "Budget moved to next year"),
    ("Reading app licences", 13, 12400, 61, "qualified", None),
    ("Cold chain pilot", 10, 45500, 84, "proposal", "Price was too high"),
    ("Tenant app rollout", 20, 66000, 118, "negotiation", "Went with a cheaper quote"),
    ("Pop-up shop fittings", 18, 9800, 152, "new", "No longer needed"),
    ("Conference catering", 11, 36000, 196, "proposal", None),
    ("Classroom tablets", 16, 118000, 238, "negotiation", "Lost to a larger competitor"),
    ("Case archive scanning", 22, 21500, 287, "qualified", "Project was cancelled"),
    ("Van leasing trial", 24, 17300, 331, "new", None),
]

# Open: name, organization, value, stage, days until its close date (negative is late)
OPEN = [
    ("Fleet telematics phase 2", 2, 96000, "negotiation", 24), ("Hospital bed frames", 1, 84500, "negotiation", -4),
    ("Test bench upgrade", 6, 48200, "negotiation", 38), ("Branch network refresh", 15, 126000, "negotiation", 45),
    ("Site cabin contract", 19, 71500, "negotiation", 31), ("Second mill lighting", 3, 38900, "negotiation", 52),
    ("Group linen contract", 11, 72000, "proposal", 52), ("Freight yard lighting", 10, 58400, "proposal", -11),
    ("Platform support renewal", 8, 64000, "proposal", 33), ("Lecture hall seating", 4, 39500, "proposal", 73),
    ("Reporting suite", 14, 52500, "proposal", 58), ("Solar yard sensors", 23, 148000, "proposal", 80),
    ("Cold store racking", 21, 43200, "proposal", 47), ("Building access cards", 20, 27600, "proposal", -7),
    ("Warehouse racking", 12, 44800, "qualified", 66), ("Minibar restock deal", 11, 27300, "qualified", 87),
    ("Dental chair leasing", 9, 88000, "qualified", 98), ("Dock door repairs", 10, 22600, "qualified", -16),
    ("Science wing fit-out", 16, 93500, "qualified", 105), ("Fraud alert service", 7, 57000, "qualified", 76),
    ("Dispensary cabinets", 17, 19400, "qualified", 61), ("Courier handhelds", 24, 34700, "qualified", 90),
    ("Winter range displays", 18, 16800, "qualified", 70),
    ("Holiday display units", 13, 9800, "new", 45), ("Tool vending trial", 12, 31500, "new", 108),
    ("Spring menu launch", 0, 18200, "new", 115), ("Checkout replacement", 5, 54700, "new", 119),
    ("Document storage", 22, 7400, "new", 82), ("Clinic waiting rooms", 1, 26900, "new", 101),
    ("Staff portal", 15, 61000, "new", 112), ("Meeting room screens", 8, 2400, "new", -2),
    ("Kitchen equipment lease", 21, 35800, "new", 94),
]  # fmt: skip
# Deals whose probability was set by hand
BY_HAND = {"Fleet telematics phase 2": 85, "Lecture hall seating": 25, "Dental chair leasing": 35}

DEAL_CALLS = [
    "Talked through the scope with {name}. Two extra sites to include.",
    "{name} asked for a clearer breakdown of the delivery costs.",
    "Checked timings with {name}. They want it in place before the end of the quarter.",
    "Went over the quote line by line. No surprises, but {name} needs sign-off.",
    "{name} confirmed who else needs to approve this.",
    "Quick call to agree next steps. {name} is keen to move ahead.",
]
DEAL_EMAILS = [
    "Sent the updated quote to {name}.",
    "Shared two customer references with {name}.",
    "{name} replied with questions about the warranty.",
    "Sent the draft contract for {name} to review.",
    "Emailed a summary of our meeting and the agreed actions.",
]
DEAL_NOTES = [
    "Budget is approved in principle. {name} is waiting for finance to confirm.",
    "They are also talking to one other supplier.",
    "{name} prefers a phased delivery over three months.",
    "Site visit went well. Measurements are in the shared folder.",
    "Payment terms of 30 days are fine with them.",
]
CONTACT_CALLS = [
    "Introductory call. {name} is reviewing suppliers this year.",
    "Caught up with {name} about plans for the next quarter.",
    "{name} asked us to call back after their planning meeting.",
    "Left a voicemail for {name}.",
]
CONTACT_EMAILS = [
    "Sent {name} our brochure and price list.",
    "{name} asked for a case study from a similar customer.",
    "Invited {name} to the spring open day.",
    "Thanked {name} for the referral.",
]
CONTACT_NOTES = [
    "Met {name} at the trade show. Worth keeping in touch.",
    "{name} prefers email to phone.",
    "{name} is now looking after purchasing for the whole group.",
    "Best time to reach {name} is before 10:00.",
]

# Follow-ups: kind, deal name or None for a lead, text, days until due
FOLLOW_UPS = [
    ("call", "Freight yard lighting", "Call {name} about the site survey dates", -9),
    ("email", "Dock door repairs", "Send {name} the revised quote", -7),
    ("note", None, "Check whether {name} has a budget holder", -6),
    ("call", "Building access cards", "Chase {name} for the signed order form", -4),
    ("email", "Hospital bed frames", "Send the revised delivery schedule to {name}", -3),
    ("call", None, "Call {name} back about their opening date", -2),
    ("email", "Meeting room screens", "Ask {name} whether they still want the screens this year", -1),
    ("note", "Reporting suite", "Prepare the demo data for {name}", -1),
    ("call", "Fleet telematics phase 2", "Agree the contract wording with {name}", 0),
    ("email", "Group linen contract", "Share the sample pack with {name}", 1),
    ("call", "Branch network refresh", "Walk {name} through the board paper", 2),
    ("note", None, "Book a first meeting with {name}", 4),
    ("email", "Platform support renewal", "Send {name} the two-year price", 5),
    ("call", "Test bench upgrade", "Confirm the installation window with {name}", 7),
    ("email", "Solar yard sensors", "Send {name} the site plan", 9),
    ("call", "Site cabin contract", "Check the ground works are finished with {name}", 12),
    ("email", "Dental chair leasing", "Send leasing terms to {name}", 15),
    ("note", None, "Invite {name} to the product day", 20),
]


def fill(conn: Connection, today: date) -> None:
    """Insert the sample data into empty tables."""
    Sample(today).insert(conn)
    check(conn)


class Sample:
    def __init__(self, today: date):
        self.today = today
        self.yesterday = today - timedelta(days=1)
        self.random = random.Random(2026)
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

    def _at(self, day: date) -> datetime:
        """A time in the working day."""
        return datetime.combine(day, time(self.random.randint(8, 16), self.random.choice(range(0, 60, 5))))

    def _ago(self, low: int, high: int) -> datetime:
        return self._at(self.today - timedelta(days=self.random.randint(low, high)))

    def _organizations(self) -> list[dict]:
        rows = []
        for number, (name, industry, website, notes) in enumerate(ORGANIZATIONS, start=1):
            created = self._ago(700, 900)
            rows.append(
                {"id": number, "name": name, "industry": industry, "website": f"https://{website}", "notes": notes}
                | _stamps(created)
            )
        return rows

    def _contacts(self) -> list[dict]:
        """80 people. The first at each organization is the one its deals start with."""
        with_organization = [number % 25 for number in range(70)]
        winners = {organization for _, organization, _ in WON}
        rows = []
        for number, (first, last) in enumerate(zip(FIRST_NAMES, LAST_NAMES, strict=True)):
            organization = with_organization[number] if number < 70 else None
            website = "mail.example" if organization is None else ORGANIZATIONS[organization][2]
            titles = LONE_TITLES if organization is None else JOB_TITLES
            if organization is None:
                status = "lead"
            elif number < 25 and organization in winners:
                status = "customer"
            else:
                status = "customer" if number % 3 == 0 else "qualified" if number % 5 < 3 else "lead"
            rows.append(
                {
                    "id": number + 1,
                    "name": f"{first} {last}",
                    "email": f"{first}.{last}@{website}".lower(),
                    "phone": f"(555) 010-{1000 + number * 37 % 9000:04}",
                    "job_title": titles[number * 7 % len(titles)],
                    "organization_id": None if organization is None else organization + 1,
                    "status": status,
                }
                | _stamps(self._ago(600, 690))
            )
        return rows

    def _add_deals(self) -> None:
        closed = iter(self._won_dates())
        for name, organization, value in WON:
            self._add_deal(name, organization, value, "won", next(closed), "won")
        for name, organization, value, days, furthest, reason in LOST:
            closed_on = self.today - timedelta(days=days)
            self._add_deal(name, organization, value, "lost", closed_on, furthest, reason)
        for name, organization, value, stage, days in OPEN:
            self._add_deal(name, organization, value, stage, self.today + timedelta(days=days), stage)

    def _won_dates(self) -> list[date]:
        """Dates in each of the last 12 months, none later than yesterday."""
        dates = []
        for month, count in zip(rules.last_twelve_months(self.today), WON_PER_MONTH, strict=True):
            first = date.fromisoformat(f"{month}-01")
            for turn in range(count):
                day = first + timedelta(days=self.random.randint(2, 12) + 14 * turn)
                dates.append(min(day, self.yesterday))
        return sorted(dates)

    def _add_deal(
        self, name: str, organization: int, value: int, stage: str, close: date, furthest: str, reason: str | None = None
    ) -> None:
        deal_id = len(self.deals) + 1
        contact = self._main_contact(name, organization, stage)
        path = list(rules.FUNNEL_STAGES[: rules.FUNNEL_STAGES.index(furthest) + 1])
        if stage == "lost":
            path.append("lost")
        # Work back from the last move to the day the deal was added
        last = close if stage in ("won", "lost") else self.today - timedelta(days=self.random.randint(1, 25))
        days = [last]
        for _ in path[1:]:
            days.insert(0, days[0] - timedelta(days=self.random.randint(6, 21)))
        times = [self._at(day) for day in days]
        for index in range(1, len(path)):
            self.activities.append(
                _activity(times[index], "stage_change", deal_id=deal_id, from_stage=path[index - 1], to_stage=path[index])
                | {"lost_reason": reason if path[index] == "lost" else None}
            )
        self.deals.append(
            {
                "id": deal_id,
                "name": name,
                "organization_id": organization + 1,
                "main_contact_id": contact["id"],
                "stage": stage,
                "value_cents": value * 100,
                "probability": BY_HAND.get(name, rules.usual_probability(stage)),
                "close_date": close,
                "furthest_stage": furthest,
                "created_at": times[0],
                "updated_at": times[-1],
            }
        )
        self._add_deal_activities(deal_id, contact, days[0], last)

    def _main_contact(self, name: str, organization: int, stage: str) -> dict:
        """Customers for won deals. Other deals are shared among the organization's contacts."""
        people = [person for person in self.contacts if person["organization_id"] == organization + 1]
        return people[0] if stage == "won" else people[len(name) % len(people)]

    def _add_deal_activities(self, deal_id: int, contact: dict, first: date, last: date) -> None:
        span = max((min(last, self.yesterday) - first).days, 0)
        for turn in range(self.random.choice([1, 2, 2, 3])):
            kind, texts = self.random.choice([("call", DEAL_CALLS), ("email", DEAL_EMAILS), ("note", DEAL_NOTES)])
            when = self._at(first + timedelta(days=self.random.randint(0, span)))
            row = _activity(when, kind, deal_id=deal_id, description=_about(self.random.choice(texts), contact))
            if turn == 0 and deal_id % 4 == 0:
                row |= {"follow_up_date": when.date() + timedelta(days=5), "done": True}
            self.activities.append(row)

    def _add_follow_ups(self) -> None:
        deal_named = {deal["name"]: deal for deal in self.deals}
        leads = iter([person for person in self.contacts if person["organization_id"] is None])
        for kind, deal_name, text, days in FOLLOW_UPS:
            due = self.today + timedelta(days=days)
            when = self._at(min(due, self.today) - timedelta(days=self.random.randint(2, 8)))
            if deal_name:
                deal = deal_named[deal_name]
                contact, link = self.contacts[deal["main_contact_id"] - 1], {"deal_id": deal["id"]}
                when = max(when, deal["created_at"])
            else:
                contact = next(leads)
                link = {"contact_id": contact["id"]}
            row = _activity(when, kind, description=_about(text, contact), **link)
            self.activities.append(row | {"follow_up_date": due})

    def _add_contact_activities(self) -> None:
        for contact in self.contacts:
            kind, texts = self.random.choice(
                [("call", CONTACT_CALLS), ("email", CONTACT_EMAILS), ("note", CONTACT_NOTES)]
            )
            row = _activity(
                self._ago(1, 240),
                kind,
                contact_id=contact["id"],
                description=_about(self.random.choice(texts), contact),
            )
            self.activities.append(row)

    def _number_columns(self) -> None:
        """Open columns start with the deal closing soonest, Won and Lost with the latest closed."""
        for stage in rules.STAGE_IDS:
            column = [deal for deal in self.deals if deal["stage"] == stage]
            column.sort(key=lambda deal: deal["close_date"], reverse=not rules.is_open(stage))
            for position, deal in enumerate(column):
                deal["position"] = position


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
        if deal.name not in BY_HAND and deal.probability != rules.usual_probability(deal.stage):
            raise ValueError(f"{deal.name}: the probability doesn't match the stage")
