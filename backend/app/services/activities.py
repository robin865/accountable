from __future__ import annotations

from sqlalchemy import (
    ColumnElement,
    Connection,
    and_,
    delete,
    desc,
    insert,
    or_,
    select,
    update,
)

from backend.app.services.common import (
    BusinessRuleError,
    NotFoundError,
    clean_optional,
    inserted_id,
    local_today_iso,
    utc_now_iso,
)
from backend.app.tables import (
    ALL_ACTIVITY_TYPES,
    USER_ACTIVITY_TYPES,
    activities,
    contacts,
    deals,
    organizations,
)


def enrich_activities(
    conn: Connection, rows: list[dict], today: str | None = None
) -> list[dict]:
    if not rows:
        return []
    ref_today = today or local_today_iso()
    contact_ids = {r["contact_id"] for r in rows if r["contact_id"] is not None}
    deal_ids = {r["deal_id"] for r in rows if r["deal_id"] is not None}

    contact_names: dict[int, str] = {}
    contact_org_ids: dict[int, int | None] = {}
    if contact_ids:
        for row in conn.execute(
            select(contacts.c.id, contacts.c.name, contacts.c.organization_id).where(
                contacts.c.id.in_(contact_ids)
            )
        ):
            contact_names[row.id] = row.name
            contact_org_ids[row.id] = row.organization_id

    deal_names: dict[int, str] = {}
    deal_org_ids: dict[int, int | None] = {}
    if deal_ids:
        for row in conn.execute(
            select(deals.c.id, deals.c.name, deals.c.organization_id).where(
                deals.c.id.in_(deal_ids)
            )
        ):
            deal_names[row.id] = row.name
            deal_org_ids[row.id] = row.organization_id

    org_ids = {
        oid
        for oid in (*deal_org_ids.values(), *contact_org_ids.values())
        if oid is not None
    }
    org_names: dict[int, str] = {}
    if org_ids:
        for row in conn.execute(
            select(organizations.c.id, organizations.c.name).where(
                organizations.c.id.in_(org_ids)
            )
        ):
            org_names[row.id] = row.name

    enriched: list[dict] = []
    for r in rows:
        fu = r["follow_up_date"]
        done = bool(r["is_done"])
        org_id = deal_org_ids.get(r["deal_id"]) if r["deal_id"] is not None else None
        if org_id is None and r["contact_id"] is not None:
            org_id = contact_org_ids.get(r["contact_id"])
        enriched.append(
            {
                **r,
                "is_system": bool(r["is_system"]),
                "is_done": done,
                "contact_name": contact_names.get(r["contact_id"])
                if r["contact_id"]
                else None,
                "deal_name": deal_names.get(r["deal_id"]) if r["deal_id"] else None,
                "organization_id": org_id,
                "organization_name": org_names.get(org_id) if org_id else None,
                "is_overdue": bool(fu and not done and fu < ref_today),
                "is_due_today": bool(fu and not done and fu == ref_today),
            }
        )
    return enriched


def _organization_activity_clause(
    conn: Connection, organization_id: int
) -> ColumnElement[bool] | None:
    org_contact_ids = [
        r[0]
        for r in conn.execute(
            select(contacts.c.id).where(contacts.c.organization_id == organization_id)
        )
    ]
    org_deal_ids = [
        r[0]
        for r in conn.execute(
            select(deals.c.id).where(deals.c.organization_id == organization_id)
        )
    ]
    org_clauses: list[ColumnElement[bool]] = []
    if org_contact_ids:
        org_clauses.append(activities.c.contact_id.in_(org_contact_ids))
    if org_deal_ids:
        org_clauses.append(activities.c.deal_id.in_(org_deal_ids))
    if not org_clauses:
        return None
    return or_(*org_clauses)


def _follow_up_clause(follow_up: str, today: str) -> ColumnElement[bool] | None:
    if follow_up == "all":
        return None
    if follow_up == "open":
        return and_(
            activities.c.follow_up_date.is_not(None),
            activities.c.is_done.is_(False),
        )
    if follow_up == "overdue":
        return and_(
            activities.c.follow_up_date.is_not(None),
            activities.c.is_done.is_(False),
            activities.c.follow_up_date < today,
        )
    if follow_up == "done":
        return and_(
            activities.c.follow_up_date.is_not(None),
            activities.c.is_done.is_(True),
        )
    raise BusinessRuleError("Invalid follow_up filter")


def _matches_activity_query(item: dict, query: str) -> bool:
    fields = (
        item["description"],
        item["contact_name"],
        item["deal_name"],
        item["organization_name"],
    )
    return any(field and query in field.lower() for field in fields)


def list_activities(
    conn: Connection,
    *,
    activity_type: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
    deal_id: int | None = None,
    follow_up: str | None = None,
    q: str | None = None,
) -> list[dict]:
    today = local_today_iso()
    clauses: list[ColumnElement[bool]] = []

    if activity_type:
        if activity_type not in ALL_ACTIVITY_TYPES:
            raise BusinessRuleError("Invalid activity type filter")
        clauses.append(activities.c.type == activity_type)

    if contact_id is not None:
        clauses.append(activities.c.contact_id == contact_id)

    if deal_id is not None:
        clauses.append(activities.c.deal_id == deal_id)

    if organization_id is not None:
        org_clause = _organization_activity_clause(conn, organization_id)
        if org_clause is None:
            return []
        clauses.append(org_clause)

    if follow_up:
        fu_clause = _follow_up_clause(follow_up, today)
        if fu_clause is not None:
            clauses.append(fu_clause)

    stmt = select(activities)
    if clauses:
        stmt = stmt.where(and_(*clauses))
    stmt = stmt.order_by(desc(activities.c.occurred_at), desc(activities.c.id))

    rows = [dict(r) for r in conn.execute(stmt).mappings().all()]
    enriched = enrich_activities(conn, rows, today)

    query = (q or "").strip().lower()
    if query:
        return [item for item in enriched if _matches_activity_query(item, query)]

    return enriched


def _verify_links(
    conn: Connection, contact_id: int | None, deal_id: int | None
) -> None:
    if contact_id is None and deal_id is None:
        raise BusinessRuleError("An activity must link to a contact, a deal, or both")
    if contact_id is not None:
        exists = conn.execute(
            select(contacts.c.id).where(contacts.c.id == contact_id)
        ).first()
        if not exists:
            raise BusinessRuleError("Linked contact does not exist")
    if deal_id is not None:
        exists = conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first()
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
    new_id = inserted_id(res)
    row = (
        conn.execute(select(activities).where(activities.c.id == new_id))
        .mappings()
        .one()
    )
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
        raise BusinessRuleError(
            "System stage-change entries cannot be modified or deleted"
        )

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
        cleaned_ts = data["occurred_at"].strip()
        if not cleaned_ts:
            raise BusinessRuleError("Occurred at must be a valid ISO-8601 timestamp")
        updates["occurred_at"] = cleaned_ts
    if "follow_up_date" in data:
        updates["follow_up_date"] = clean_optional(data["follow_up_date"])
    if "is_done" in data and data["is_done"] is not None:
        updates["is_done"] = bool(data["is_done"])

    next_contact_id = (
        data["contact_id"] if "contact_id" in data else current["contact_id"]
    )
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

    row = (
        conn.execute(select(activities).where(activities.c.id == activity_id))
        .mappings()
        .one()
    )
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
        raise BusinessRuleError(
            "System stage-change entries cannot be modified or deleted"
        )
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
