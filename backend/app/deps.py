from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import Connection

from backend.app.db import get_engine


def get_conn() -> Generator[Connection, None, None]:
    engine = get_engine()
    with engine.begin() as conn:
        yield conn
