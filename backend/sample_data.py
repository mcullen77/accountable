"""The names, deals and wording that seed.py builds the sample data from."""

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

# Won: name, organization (its place in the list above), value in dollars. In the order they were won, oldest first.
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

# The statuses of contacts at organizations that haven't bought anything, given out in turn
OTHER_STATUSES = [
    "customer", "qualified", "qualified", "customer", "lead",
    "qualified", "customer", "qualified", "lead", "customer",
    "qualified", "qualified", "customer", "lead", "lead",
]
