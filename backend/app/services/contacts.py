from __future__ import annotations

from sqlalchemy import (
    Connection,
    and_,
    asc,
    delete,
    desc,
    func,
    insert,
    or_,
    select,
    update,
)

from backend.app.services.activities import enrich_activities
from backend.app.services.common import (
    BusinessRuleError,
    NotFoundError,
    calc_expected_revenue,
    clean_optional,
    inserted_id,
    is_deal_overdue,
    local_today_iso,
    utc_now_iso,
)
from backend.app.tables import (
    CONTACT_STATUSES,
    activities,
    contacts,
    deals,
    organizations,
)


def _ensure_org_exists(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    exists = conn.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if not exists:
        raise BusinessRuleError("Organization does not exist")


def list_contacts(
    conn: Connection, status: str | None = None, organization_id: int | None = None
) -> list[dict]:
    stmt = select(contacts)
    if status:
        if status not in CONTACT_STATUSES:
            raise BusinessRuleError("Invalid contact status")
        stmt = stmt.where(contacts.c.status == status)
    if organization_id is not None:
        stmt = stmt.where(contacts.c.organization_id == organization_id)
    stmt = stmt.order_by(asc(func.lower(contacts.c.name)), asc(contacts.c.id))
    rows = conn.execute(stmt).mappings().all()

    org_ids = {r["organization_id"] for r in rows if r["organization_id"] is not None}
    org_names: dict[int, str] = {}
    if org_ids:
        for o in conn.execute(
            select(organizations.c.id, organizations.c.name).where(
                organizations.c.id.in_(org_ids)
            )
        ):
            org_names[o.id] = o.name

    deal_counts: dict[int, int] = {}
    for row in conn.execute(
        select(deals.c.contact_id, func.count(deals.c.id))
        .where(deals.c.contact_id.is_not(None))
        .group_by(deals.c.contact_id)
    ):
        deal_counts[row[0]] = int(row[1])

    return [
        {
            **dict(r),
            "organization_name": org_names.get(r["organization_id"])
            if r["organization_id"]
            else None,
            "deal_count": deal_counts.get(r["id"], 0),
        }
        for r in rows
    ]


def get_contact(conn: Connection, contact_id: int) -> dict:
    contact = (
        conn.execute(select(contacts).where(contacts.c.id == contact_id))
        .mappings()
        .first()
    )
    if not contact:
        raise NotFoundError("Contact not found")

    today = local_today_iso()
    org_summary = None
    if contact["organization_id"] is not None:
        org_row = (
            conn.execute(
                select(
                    organizations.c.id,
                    organizations.c.name,
                    organizations.c.industry,
                ).where(organizations.c.id == contact["organization_id"])
            )
            .mappings()
            .first()
        )
        if org_row:
            org_summary = dict(org_row)

    linked_deals_rows = (
        conn.execute(
            select(deals)
            .where(deals.c.contact_id == contact_id)
            .order_by(asc(deals.c.stage), asc(deals.c.position), asc(deals.c.id))
        )
        .mappings()
        .all()
    )

    deal_org_ids = {d["organization_id"] for d in linked_deals_rows}
    org_names: dict[int, str] = {}
    if deal_org_ids:
        for o in conn.execute(
            select(organizations.c.id, organizations.c.name).where(
                organizations.c.id.in_(deal_org_ids)
            )
        ):
            org_names[o.id] = o.name

    linked_deals = [
        {
            **dict(d),
            "organization_name": org_names.get(d["organization_id"], ""),
            "contact_name": contact["name"],
            "expected_revenue": calc_expected_revenue(
                int(d["value"]), int(d["probability"])
            ),
            "is_overdue": is_deal_overdue(d["stage"], d["close_date"], today),
        }
        for d in linked_deals_rows
    ]

    deal_ids = [d["id"] for d in linked_deals_rows]
    if deal_ids:
        timeline_clause = or_(
            activities.c.contact_id == contact_id,
            activities.c.deal_id.in_(deal_ids),
        )
    else:
        timeline_clause = activities.c.contact_id == contact_id

    act_rows = (
        conn.execute(
            select(activities)
            .where(timeline_clause)
            .order_by(desc(activities.c.occurred_at), desc(activities.c.id))
        )
        .mappings()
        .all()
    )
    # Deduplicate by activity ID preserving newest-first order
    seen: set[int] = set()
    unique_rows: list[dict] = []
    for r in act_rows:
        if r["id"] not in seen:
            seen.add(r["id"])
            unique_rows.append(dict(r))

    timeline = enrich_activities(conn, unique_rows, today)

    return {
        **dict(contact),
        "organization_name": org_summary["name"] if org_summary else None,
        "deal_count": len(linked_deals),
        "organization": org_summary,
        "deals": linked_deals,
        "timeline": timeline,
    }


def create_contact(conn: Connection, data: dict) -> dict:
    status = data.get("status") or "lead"
    if status not in CONTACT_STATUSES:
        raise BusinessRuleError("Status must be lead, qualified, or customer")
    org_id = data.get("organization_id")
    _ensure_org_exists(conn, org_id)

    now = utc_now_iso()
    values = {
        "name": data["name"].strip(),
        "email": clean_optional(data.get("email")),
        "phone": clean_optional(data.get("phone")),
        "job_title": clean_optional(data.get("job_title")),
        "organization_id": org_id,
        "status": status,
        "created_at": now,
        "updated_at": now,
    }
    res = conn.execute(insert(contacts).values(**values))
    new_id = inserted_id(res)
    detail = get_contact(conn, new_id)
    return {
        k: v
        for k, v in detail.items()
        if k not in ("organization", "deals", "timeline")
    }


def update_contact(conn: Connection, contact_id: int, data: dict) -> dict:
    current = (
        conn.execute(select(contacts).where(contacts.c.id == contact_id))
        .mappings()
        .first()
    )
    if not current:
        raise NotFoundError("Contact not found")

    updates: dict = {}
    if "name" in data and data["name"] is not None:
        updates["name"] = data["name"].strip()
    if "email" in data:
        updates["email"] = clean_optional(data["email"])
    if "phone" in data:
        updates["phone"] = clean_optional(data["phone"])
    if "job_title" in data:
        updates["job_title"] = clean_optional(data["job_title"])
    if "status" in data and data["status"] is not None:
        if data["status"] not in CONTACT_STATUSES:
            raise BusinessRuleError("Status must be lead, qualified, or customer")
        updates["status"] = data["status"]

    org_changed = False
    new_org_id = current["organization_id"]
    if "organization_id" in data:
        new_org_id = data["organization_id"]
        _ensure_org_exists(conn, new_org_id)
        if new_org_id != current["organization_id"]:
            org_changed = True
            updates["organization_id"] = new_org_id

    if updates:
        updates["updated_at"] = utc_now_iso()
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**updates)
        )

    if org_changed:
        # Preserve Deal -> Organization -> Main Contact invariant
        if new_org_id is None:
            conn.execute(
                update(deals)
                .where(deals.c.contact_id == contact_id)
                .values(contact_id=None, updated_at=utc_now_iso())
            )
        else:
            conn.execute(
                update(deals)
                .where(
                    and_(
                        deals.c.contact_id == contact_id,
                        deals.c.organization_id != new_org_id,
                    )
                )
                .values(contact_id=None, updated_at=utc_now_iso())
            )

    detail = get_contact(conn, contact_id)
    return {
        k: v
        for k, v in detail.items()
        if k not in ("organization", "deals", "timeline")
    }


def get_contact_delete_impact(conn: Connection, contact_id: int) -> dict:
    exists = conn.execute(
        select(contacts.c.id).where(contacts.c.id == contact_id)
    ).first()
    if not exists:
        raise NotFoundError("Contact not found")

    deals_to_unlink = int(
        conn.execute(
            select(func.count(deals.c.id)).where(deals.c.contact_id == contact_id)
        ).scalar_one()
    )
    activities_to_delete = int(
        conn.execute(
            select(func.count(activities.c.id)).where(
                and_(
                    activities.c.contact_id == contact_id,
                    activities.c.deal_id.is_(None),
                )
            )
        ).scalar_one()
    )
    activities_to_unlink = int(
        conn.execute(
            select(func.count(activities.c.id)).where(
                and_(
                    activities.c.contact_id == contact_id,
                    activities.c.deal_id.is_not(None),
                )
            )
        ).scalar_one()
    )
    return {
        "deals_to_unlink": deals_to_unlink,
        "activities_to_delete": activities_to_delete,
        "activities_to_unlink": activities_to_unlink,
    }


def delete_contact(conn: Connection, contact_id: int) -> None:
    exists = conn.execute(
        select(contacts.c.id).where(contacts.c.id == contact_id)
    ).first()
    if not exists:
        raise NotFoundError("Contact not found")

    now = utc_now_iso()
    conn.execute(
        update(deals)
        .where(deals.c.contact_id == contact_id)
        .values(contact_id=None, updated_at=now)
    )
    conn.execute(
        update(activities)
        .where(
            and_(
                activities.c.contact_id == contact_id,
                activities.c.deal_id.is_not(None),
            )
        )
        .values(contact_id=None, updated_at=now)
    )
    conn.execute(
        delete(activities).where(
            and_(
                activities.c.contact_id == contact_id,
                activities.c.deal_id.is_(None),
            )
        )
    )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
