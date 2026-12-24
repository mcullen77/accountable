"""The database connection. Only this file and reset.py know the database is SQLite."""

from collections.abc import Generator
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path

from sqlalchemy import Connection, Engine, create_engine, event

from backend import config, seed, tables

LOCK_TIMEOUT_SECONDS = 15


def make_engine(path: Path) -> Engine:
    # isolation_level None stops the driver opening transactions itself; _begin opens them instead.
    engine = create_engine(f"sqlite:///{path}", connect_args={"isolation_level": None, "timeout": LOCK_TIMEOUT_SECONDS})
    event.listen(engine, "connect", _on_connect)
    event.listen(engine, "begin", _begin)
    return engine


def _on_connect(connection, _record) -> None:
    connection.execute("PRAGMA foreign_keys = ON")


def _begin(conn: Connection) -> None:
    # A transaction that will write takes its turn at the start. Two that read first and then
    # both try to write would otherwise fail with "database is locked".
    writes = conn.get_execution_options().get("writes", False)
    conn.exec_driver_sql("BEGIN IMMEDIATE" if writes else "BEGIN")


def writing(engine: Engine) -> Engine:
    """The same engine, for transactions that change data."""
    return engine.execution_options(writes=True)


@lru_cache
def _engine_for(path: Path) -> Engine:
    return make_engine(path)


def close() -> None:
    """Close every connection. The next use opens new ones, as a new process would."""
    reader().dispose()
    _engine_for.cache_clear()


def reader() -> Engine:
    return _engine_for(config.database_path())


def writer() -> Engine:
    return writing(reader())


def create_if_missing(path: Path) -> bool:
    """Build the sample database in a temporary file, then rename it into place.

    An interrupted start can't leave half a database. One the user has emptied is left alone.
    """
    if path.exists():
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    unfinished = path.with_name(f"{path.name}.new")
    unfinished.unlink(missing_ok=True)
    with transaction_on(unfinished) as conn:
        tables.metadata.create_all(conn)
        seed.fill(conn, config.today())
    unfinished.rename(path)
    return True


@contextmanager
def transaction_on(path: Path) -> Generator[Connection]:
    """One transaction that changes a database file, with nothing left open after it."""
    engine = make_engine(path)
    try:
        with writing(engine).begin() as conn:
            yield conn
    finally:
        engine.dispose()
