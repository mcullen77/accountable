"""L9: the backend's layers only depend downwards."""

import ast
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parent.parent
SERVICES = sorted((BACKEND / "services").glob("*.py"))


def imports(path: Path) -> set[str]:
    found = set()
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            found |= {alias.name for alias in node.names}
        elif isinstance(node, ast.ImportFrom) and node.module:
            found |= {node.module} | {f"{node.module}.{alias.name}" for alias in node.names}
    return found


@pytest.mark.parametrize("path", [*SERVICES, BACKEND / "rules.py", BACKEND / "tables.py"], ids=lambda path: path.stem)
def test_L9_services_and_rules_know_nothing_of_http(path):
    for name in imports(path):
        assert not name.startswith(("fastapi", "starlette", "backend.routes", "backend.main", "sqlite3")), name
        assert name not in ("backend.db", "backend.config"), name


def test_L9_deals_does_not_import_contacts_or_organizations():
    names = imports(BACKEND / "services" / "deals.py")
    assert not names & {"backend.services.contacts", "backend.services.organizations"}
