"""Settings from the environment, and the one source of today's date."""

import os
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATABASE = ROOT / "data" / "accountable.db"


def database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DATABASE).resolve()


def now() -> datetime:
    """The local date and time, to the minute. The tests fix the date with ACCOUNTABLE_TODAY."""
    current = datetime.now().replace(second=0, microsecond=0)
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    return datetime.combine(date.fromisoformat(fixed), current.time()) if fixed else current


def today() -> date:
    return now().date()
