from __future__ import annotations

from sqlalchemy import Connection, delete, insert, select, update

from backend.app.services.common import (
    BusinessRuleError,
    NotFoundError,
    clean_optional,
    local_today_iso,
    utc_now_iso,
)
from backend.app.tables import USER_ACTIVITY_TYPES, activities, contacts, deals


def enrich_activities(
    conn: Connection, rows: list[dict], today: str | None = None
) -> list[dict]:
    if not rows:
        return []
    ref_today = today or local_today_iso()
    contact_ids = {r["contact_id"] for r in rows if r["contact_id"] is not None}
    deal_ids = {r["deal_id"] for r in rows if r["deal_id"] is not None}

    contact_names: dict[int, str] = {}
    if contact_ids:
        for row in conn.execute(
            select(contacts.c.id, contacts.c.name).where(contacts.c.id.in_(contact_ids))
        ):
            contact_names[row.id] = row.name

    deal_names: dict[int, str] = {}
    if deal_ids:
        for row in conn.execute(
            select(deals.c.id, deals.c.name).where(deals.c.id.in_(deal_ids))
        ):
            deal_names[row.id] = row.name

    enriched: list[dict] = []
    for r in rows:
        fu = r["follow_up_date"]
        done = bool(r["is_done"])
        enriched.append(
            {
                **r,
                "is_system": bool(r["is_system"]),
                "is_done": done,
                "contact_name": contact_names.get(r["contact_id"]) if r["contact_id"] else None,
                "deal_name": deal_names.get(r["deal_id"]) if r["deal_id"] else None,
                "is_overdue": bool(fu and not done and fu < ref_today),
                "is_due_today": bool(fu and not done and fu == ref_today),
            }
        )
    return enriched


def _verify_links(conn: Connection, contact_id: int | None, deal_id: int | None) -> None:
    if contact_id is None and deal_id is None:
        raise BusinessRuleError("An activity must link to a contact, a deal, or both")
    if contact_id is not None:
        exists = conn.execute(
            select(contacts.c.id).where(contacts.c.id == contact_id)
        ).first()
        if not exists:
            raise BusinessRuleError("Linked contact does not exist")
    if deal_id is not None:
        exists = conn.execute(
            select(deals.c.id).where(deals.c.id == deal_id)
        ).first()
        if not exists:
            raise BusinessRuleError("Linked deal does not exist")


def create_activity(conn: Connection, data: dict) -> dict:
    activity_type = data["type"]
    if activity_type not in USER_ACTIVITY_TYPES:
        raise BusinessRuleError("Activity type must be note, call, or email")
    contact_id = data.get("contact_id")
    deal_id = data.get("deal_id")
    _verify_links(conn, contact_id, deal_id)

    now = utc_now_iso()
    values = {
        "type": activity_type,
        "is_system": False,
        "contact_id": contact_id,
        "deal_id": deal_id,
        "description": data["description"].strip(),
        "occurred_at": clean_optional(data.get("occurred_at")) or now,
        "follow_up_date": clean_optional(data.get("follow_up_date")),
        "is_done": bool(data.get("is_done", False)),
        "created_at": now,
        "updated_at": now,
    }
    res = conn.execute(insert(activities).values(**values))
    new_id = int(res.inserted_primary_key[0])
    row = conn.execute(select(activities).where(activities.c.id == new_id)).mappings().one()
    return enrich_activities(conn, [dict(row)])[0]


def update_activity(conn: Connection, activity_id: int, data: dict) -> dict:
    current = (
        conn.execute(select(activities).where(activities.c.id == activity_id))
        .mappings()
        .first()
    )
    if not current:
        raise NotFoundError("Activity not found")
    if current["is_system"]:
        raise BusinessRuleError("System stage-change entries cannot be modified or deleted")

    updates: dict = {}
    if "type" in data and data["type"] is not None:
        if data["type"] not in USER_ACTIVITY_TYPES:
            raise BusinessRuleError("Activity type must be note, call, or email")
        updates["type"] = data["type"]
    if "description" in data and data["description"] is not None:
        desc_text = data["description"].strip()
        if not desc_text:
            raise BusinessRuleError("Description is required")
        updates["description"] = desc_text
    if "occurred_at" in data and data["occurred_at"] is not None:
        updates["occurred_at"] = data["occurred_at"].strip()
    if "follow_up_date" in data:
        updates["follow_up_date"] = clean_optional(data["follow_up_date"])
    if "is_done" in data and data["is_done"] is not None:
        updates["is_done"] = bool(data["is_done"])

    next_contact_id = data["contact_id"] if "contact_id" in data else current["contact_id"]
    next_deal_id = data["deal_id"] if "deal_id" in data else current["deal_id"]
    if "contact_id" in data or "deal_id" in data:
        _verify_links(conn, next_contact_id, next_deal_id)
        updates["contact_id"] = next_contact_id
        updates["deal_id"] = next_deal_id

    if updates:
        updates["updated_at"] = utc_now_iso()
        conn.execute(
            update(activities).where(activities.c.id == activity_id).values(**updates)
        )

    row = conn.execute(select(activities).where(activities.c.id == activity_id)).mappings().one()
    return enrich_activities(conn, [dict(row)])[0]


def delete_activity(conn: Connection, activity_id: int) -> None:
    current = (
        conn.execute(select(activities).where(activities.c.id == activity_id))
        .mappings()
        .first()
    )
    if not current:
        raise NotFoundError("Activity not found")
    if current["is_system"]:
        raise BusinessRuleError("System stage-change entries cannot be modified or deleted")
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def insert_stage_change(
    conn: Connection, deal_id: int, old_stage: str, new_stage: str
) -> None:
    now = utc_now_iso()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            is_system=True,
            contact_id=None,
            deal_id=deal_id,
            description=f"Moved from {old_stage} to {new_stage}",
            occurred_at=now,
            follow_up_date=None,
            is_done=False,
            created_at=now,
            updated_at=now,
        )
    )
