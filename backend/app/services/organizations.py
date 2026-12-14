from __future__ import annotations

from sqlalchemy import Connection, asc, delete, desc, func, insert, or_, select, update

from backend.app.services.activities import enrich_activities
from backend.app.services.common import (
    NotFoundError,
    calc_expected_revenue,
    clean_optional,
    inserted_id,
    is_deal_overdue,
    local_today_iso,
    utc_now_iso,
)
from backend.app.services.deals import compact_stage_positions
from backend.app.tables import OPEN_STAGES, activities, contacts, deals, organizations


def list_organizations(conn: Connection) -> list[dict]:
    org_rows = (
        conn.execute(
            select(organizations).order_by(
                asc(func.lower(organizations.c.name)), asc(organizations.c.id)
            )
        )
        .mappings()
        .all()
    )

    contact_counts: dict[int, int] = {}
    for row in conn.execute(
        select(contacts.c.organization_id, func.count(contacts.c.id))
        .where(contacts.c.organization_id.is_not(None))
        .group_by(contacts.c.organization_id)
    ):
        contact_counts[row[0]] = int(row[1])

    deal_counts: dict[int, int] = {}
    open_deal_counts: dict[int, int] = {}
    open_values: dict[int, int] = {}
    for row in conn.execute(
        select(deals.c.organization_id, deals.c.stage, deals.c.value)
    ):
        oid = row.organization_id
        deal_counts[oid] = deal_counts.get(oid, 0) + 1
        if row.stage in OPEN_STAGES:
            open_deal_counts[oid] = open_deal_counts.get(oid, 0) + 1
            open_values[oid] = open_values.get(oid, 0) + int(row.value)

    return [
        {
            **dict(o),
            "contact_count": contact_counts.get(o["id"], 0),
            "deal_count": deal_counts.get(o["id"], 0),
            "open_deal_count": open_deal_counts.get(o["id"], 0),
            "open_deal_value": open_values.get(o["id"], 0),
        }
        for o in org_rows
    ]


def get_organization(conn: Connection, org_id: int) -> dict:
    org = (
        conn.execute(select(organizations).where(organizations.c.id == org_id))
        .mappings()
        .first()
    )
    if not org:
        raise NotFoundError("Organization not found")

    today = local_today_iso()
    org_contacts = (
        conn.execute(
            select(contacts)
            .where(contacts.c.organization_id == org_id)
            .order_by(asc(func.lower(contacts.c.name)), asc(contacts.c.id))
        )
        .mappings()
        .all()
    )
    contact_name_by_id = {c["id"]: c["name"] for c in org_contacts}

    deal_count_by_contact: dict[int, int] = {}
    org_deals = (
        conn.execute(
            select(deals)
            .where(deals.c.organization_id == org_id)
            .order_by(asc(deals.c.stage), asc(deals.c.position), asc(deals.c.id))
        )
        .mappings()
        .all()
    )
    for d in org_deals:
        if d["contact_id"] is not None:
            deal_count_by_contact[d["contact_id"]] = (
                deal_count_by_contact.get(d["contact_id"], 0) + 1
            )

    contacts_out = [
        {
            **dict(c),
            "organization_name": org["name"],
            "deal_count": deal_count_by_contact.get(c["id"], 0),
        }
        for c in org_contacts
    ]
    deals_out = [
        {
            **dict(d),
            "organization_name": org["name"],
            "contact_name": contact_name_by_id.get(d["contact_id"])
            if d["contact_id"]
            else None,
            "expected_revenue": calc_expected_revenue(
                int(d["value"]), int(d["probability"])
            ),
            "is_overdue": is_deal_overdue(d["stage"], d["close_date"], today),
        }
        for d in org_deals
    ]
    open_deal_count = sum(1 for d in org_deals if d["stage"] in OPEN_STAGES)
    open_deal_value = sum(
        int(d["value"]) for d in org_deals if d["stage"] in OPEN_STAGES
    )

    contact_ids = [c["id"] for c in org_contacts]
    deal_ids = [d["id"] for d in org_deals]
    act_filter = _org_activities_filter(contact_ids, deal_ids)
    timeline_rows: list[dict] = []
    if act_filter is not None:
        timeline_rows = [
            dict(r)
            for r in conn.execute(
                select(activities)
                .where(act_filter)
                .order_by(desc(activities.c.occurred_at), desc(activities.c.id))
            )
            .mappings()
            .all()
        ]
    timeline = enrich_activities(conn, timeline_rows, today)

    return {
        **dict(org),
        "contact_count": len(contacts_out),
        "deal_count": len(deals_out),
        "open_deal_count": open_deal_count,
        "open_deal_value": open_deal_value,
        "contacts": contacts_out,
        "deals": deals_out,
        "timeline": timeline,
    }


def create_organization(conn: Connection, data: dict) -> dict:
    now = utc_now_iso()
    values = {
        "name": data["name"].strip(),
        "website": clean_optional(data.get("website")),
        "industry": clean_optional(data.get("industry")),
        "notes": clean_optional(data.get("notes")),
        "created_at": now,
        "updated_at": now,
    }
    res = conn.execute(insert(organizations).values(**values))
    new_id = inserted_id(res)
    row = (
        conn.execute(select(organizations).where(organizations.c.id == new_id))
        .mappings()
        .one()
    )
    return {
        **dict(row),
        "contact_count": 0,
        "deal_count": 0,
        "open_deal_count": 0,
        "open_deal_value": 0,
    }


def update_organization(conn: Connection, org_id: int, data: dict) -> dict:
    current = (
        conn.execute(select(organizations).where(organizations.c.id == org_id))
        .mappings()
        .first()
    )
    if not current:
        raise NotFoundError("Organization not found")

    updates: dict = {}
    if "name" in data and data["name"] is not None:
        updates["name"] = data["name"].strip()
    if "website" in data:
        updates["website"] = clean_optional(data["website"])
    if "industry" in data:
        updates["industry"] = clean_optional(data["industry"])
    if "notes" in data:
        updates["notes"] = clean_optional(data["notes"])

    if updates:
        updates["updated_at"] = utc_now_iso()
        conn.execute(
            update(organizations).where(organizations.c.id == org_id).values(**updates)
        )

    full = get_organization(conn, org_id)
    return {k: v for k, v in full.items() if k not in ("contacts", "deals", "timeline")}


def _org_linked_ids(conn: Connection, org_id: int) -> tuple[list[int], list[int]]:
    org = conn.execute(
        select(organizations.c.id).where(organizations.c.id == org_id)
    ).first()
    if not org:
        raise NotFoundError("Organization not found")
    contact_ids = [
        r[0]
        for r in conn.execute(
            select(contacts.c.id).where(contacts.c.organization_id == org_id)
        )
    ]
    deal_ids = [
        r[0]
        for r in conn.execute(
            select(deals.c.id).where(deals.c.organization_id == org_id)
        )
    ]
    return contact_ids, deal_ids


def _org_activities_filter(contact_ids: list[int], deal_ids: list[int]):
    clauses = []
    if contact_ids:
        clauses.append(activities.c.contact_id.in_(contact_ids))
    if deal_ids:
        clauses.append(activities.c.deal_id.in_(deal_ids))
    if not clauses:
        return None
    return or_(*clauses)


def get_organization_delete_impact(conn: Connection, org_id: int) -> dict:
    contact_ids, deal_ids = _org_linked_ids(conn, org_id)
    act_filter = _org_activities_filter(contact_ids, deal_ids)
    activities_count = 0
    if act_filter is not None:
        activities_count = int(
            conn.execute(
                select(func.count(activities.c.id)).where(act_filter)
            ).scalar_one()
        )
    return {
        "contacts_to_delete": len(contact_ids),
        "deals_to_delete": len(deal_ids),
        "activities_to_delete": activities_count,
    }


def delete_organization(conn: Connection, org_id: int) -> None:
    contact_ids, deal_ids = _org_linked_ids(conn, org_id)
    affected_stages: list[str] = []
    if deal_ids:
        affected_stages = [
            r[0]
            for r in conn.execute(
                select(deals.c.stage).where(deals.c.id.in_(deal_ids)).distinct()
            )
        ]
    act_filter = _org_activities_filter(contact_ids, deal_ids)
    if act_filter is not None:
        conn.execute(delete(activities).where(act_filter))
    if deal_ids:
        conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))
    if contact_ids:
        conn.execute(delete(contacts).where(contacts.c.id.in_(contact_ids)))
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
    for stage in affected_stages:
        compact_stage_positions(conn, stage)
