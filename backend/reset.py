"""npm run seed: ask, save a backup, then put the sample data back."""

import argparse
import sqlite3
import sys
from collections.abc import Callable
from contextlib import closing
from datetime import datetime
from pathlib import Path

from sqlalchemy import delete
from sqlalchemy.exc import SQLAlchemyError

from backend import config, db, seed, tables

QUESTION = "This replaces all data with the sample data. A backup is saved first. Continue? (y/N) "
YES = ("y", "yes")


def back_up(path: Path) -> Path:
    """Copy the database with SQLite's own backup, which is safe while the app is running."""
    backup = _new_backup_path(path)
    backup.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as source, closing(sqlite3.connect(backup)) as target:
        source.backup(target)
    return backup


def _new_backup_path(path: Path) -> Path:
    """Named after the time, with a number added if there is already a backup from the same second."""
    name = f"{path.stem}-{datetime.now():%Y%m%d-%H%M%S}"
    backup = path.parent / "backups" / f"{name}.db"
    copies = 1
    while backup.exists():
        copies += 1
        backup = backup.with_name(f"{name}-{copies}.db")
    return backup


def refill(path: Path) -> None:
    """Empty and refill in one transaction, so a failure keeps the old data."""
    with db.transaction_on(path) as conn:
        tables.metadata.create_all(conn)
        for table in reversed(tables.metadata.sorted_tables):
            conn.execute(delete(table))
        seed.fill(conn, config.today())


def ask_first() -> bool:
    return input(QUESTION).strip().lower() in YES


def reset(path: Path, confirm: Callable[[], bool]) -> bool:
    if db.create_if_missing(path):
        print("There was no database yet, so a new one was created with the sample data.")
        return True
    if not confirm():
        print("Nothing was changed.")
        return False
    backup = back_up(path)
    print(f"Backup saved to {backup}")
    refill(path)
    print("The sample data is back.")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(prog="npm run seed --", description="Reset Accountable to its sample data.")
    parser.add_argument("--yes", action="store_true", help="skip the question")
    arguments = parser.parse_args()
    try:
        reset(config.database_path(), (lambda: True) if arguments.yes else ask_first)
    except EOFError:
        print("\nNothing was changed. Use --yes to skip the question.")
        return 1
    except (OSError, sqlite3.Error, SQLAlchemyError) as error:
        print(f"The reset failed, so your data has not been changed. {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
