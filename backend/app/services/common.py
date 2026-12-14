from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import CursorResult

from backend.app.tables import OPEN_STAGES


class NotFoundError(Exception):
    """Raised when a requested record does not exist."""


class BusinessRuleError(Exception):
    """Raised when a domain invariant or business rule is violated."""


def utc_now_iso() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def inserted_id(res: CursorResult[Any]) -> int:
    pk = res.inserted_primary_key
    if pk is None or pk[0] is None:
        raise RuntimeError("Insert did not return a primary key")
    return int(pk[0])


def local_today_iso() -> str:
    return date.today().isoformat()


def calc_expected_revenue(value: int, probability: int) -> int:
    # Half-up integer rounding to match frontend Math.round() for non-negative values
    return (value * probability + 50) // 100


def is_deal_overdue(
    stage: str, close_date: str | None, today: str | None = None
) -> bool:
    if stage not in OPEN_STAGES or not close_date:
        return False
    ref_today = today or local_today_iso()
    return close_date < ref_today


def clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None
