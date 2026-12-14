from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.db import dispose_engines
from backend.app.main import create_app


@pytest.fixture()
def client(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Generator[TestClient, None, None]:
    db_file = tmp_path / "test_accountable.db"
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(db_file))
    dispose_engines()
    app = create_app()
    with TestClient(app) as tc:
        yield tc
    dispose_engines()


@pytest.fixture()
def empty_client(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Generator[TestClient, None, None]:
    """Client with initialized schema and cleared tables for clean unit tests."""
    db_file = tmp_path / "empty_accountable.db"
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(db_file))
    dispose_engines()
    app = create_app()
    with TestClient(app) as tc:
        # Clear seeded rows via tables using SQLAlchemy Core
        from sqlalchemy import delete

        from backend.app.db import get_engine
        from backend.app.tables import activities, contacts, deals, organizations

        with get_engine().begin() as conn:
            conn.execute(delete(activities))
            conn.execute(delete(deals))
            conn.execute(delete(contacts))
            conn.execute(delete(organizations))
        yield tc
    dispose_engines()
