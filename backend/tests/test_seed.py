from __future__ import annotations

from pathlib import Path

import pytest

from backend.app.db import dispose_engines, get_engine
from backend.app.seed import reset_and_seed, seed_if_empty


def test_auto_seed_on_empty_db_and_idempotency(client):
    orgs = client.get("/api/organizations").json()
    contacts = client.get("/api/contacts").json()
    deals = client.get("/api/deals").json()
    dash = client.get("/api/dashboard").json()

    assert len(orgs) == 8
    assert len(contacts) == 18
    assert len(deals) == 24
    assert dash["kpis"]["open_deal_count"] == 13
    assert dash["kpis"]["overdue_open_deals"] == 3
    assert dash["kpis"]["overdue_follow_ups"] == 3
    assert dash["kpis"]["due_today_follow_ups"] == 2

    # Calling seed_if_empty again must not duplicate or overwrite data
    assert seed_if_empty(get_engine()) is False
    assert len(client.get("/api/organizations").json()) == 8


def test_reset_and_seed_restores_baseline(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    db_file = tmp_path / "reset_test.db"
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(db_file))
    dispose_engines()

    engine = get_engine()
    assert seed_if_empty(engine) is True
    counts = reset_and_seed(engine)
    assert counts == {
        "organizations": 8,
        "contacts": 18,
        "deals": 24,
        "activities": 30,
    }
    dispose_engines()
