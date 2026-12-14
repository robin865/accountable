from __future__ import annotations

from sqlalchemy import Connection, and_, asc, delete, desc, func, insert, select, update

from backend.app.services.activities import enrich_activities, insert_stage_change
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
    CLOSED_STAGES,
    DEAL_STAGES,
    OPEN_STAGES,
    STAGE_DEFAULT_PROBABILITY,
    activities,
    contacts,
    deals,
    organizations,
)


def _validate_org_and_contact(
    conn: Connection, organization_id: int, contact_id: int | None
) -> None:
    org = conn.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if not org:
        raise BusinessRuleError("Organization does not exist")
    if contact_id is not None:
        contact = (
            conn.execute(
                select(contacts.c.id, contacts.c.organization_id).where(
                    contacts.c.id == contact_id
                )
            )
            .mappings()
            .first()
        )
        if not contact:
            raise BusinessRuleError("Main contact does not exist")
        if contact["organization_id"] != organization_id:
            raise BusinessRuleError(
                "Main contact must belong to the selected organization"
            )


def compact_stage_positions(conn: Connection, stage: str) -> None:
    rows = conn.execute(
        select(deals.c.id, deals.c.position)
        .where(deals.c.stage == stage)
        .order_by(asc(deals.c.position), asc(deals.c.id))
    ).all()
    for idx, row in enumerate(rows):
        if row.position != idx:
            conn.execute(update(deals).where(deals.c.id == row.id).values(position=idx))


def _enrich_deals(
    conn: Connection, rows: list[dict], today: str | None = None
) -> list[dict]:
    if not rows:
        return []
    ref_today = today or local_today_iso()
    org_ids = {r["organization_id"] for r in rows}
    contact_ids = {r["contact_id"] for r in rows if r["contact_id"] is not None}

    org_names: dict[int, str] = {}
    if org_ids:
        for o in conn.execute(
            select(organizations.c.id, organizations.c.name).where(
                organizations.c.id.in_(org_ids)
            )
        ):
            org_names[o.id] = o.name

    contact_names: dict[int, str] = {}
    if contact_ids:
        for c in conn.execute(
            select(contacts.c.id, contacts.c.name).where(contacts.c.id.in_(contact_ids))
        ):
            contact_names[c.id] = c.name

    return [
        {
            **r,
            "organization_name": org_names.get(r["organization_id"], ""),
            "contact_name": contact_names.get(r["contact_id"])
            if r["contact_id"]
            else None,
            "expected_revenue": calc_expected_revenue(
                int(r["value"]), int(r["probability"])
            ),
            "is_overdue": is_deal_overdue(r["stage"], r["close_date"], ref_today),
        }
        for r in rows
    ]


def get_board_summary(conn: Connection) -> dict:
    all_rows = conn.execute(
        select(deals.c.stage, deals.c.value, deals.c.probability)
    ).all()
    columns: dict[str, dict] = {
        s: {"stage": s, "deal_count": 0, "total_value": 0, "expected_revenue": 0}
        for s in DEAL_STAGES
    }
    open_value = 0
    open_expected = 0
    open_count = 0
    for row in all_rows:
        exp = calc_expected_revenue(int(row.value), int(row.probability))
        col = columns[row.stage]
        col["deal_count"] += 1
        col["total_value"] += int(row.value)
        col["expected_revenue"] += exp
        if row.stage in OPEN_STAGES:
            open_value += int(row.value)
            open_expected += exp
            open_count += 1
    return {
        "open_pipeline_value": open_value,
        "open_expected_revenue": open_expected,
        "open_deal_count": open_count,
        "columns": [columns[s] for s in DEAL_STAGES],
    }


def list_deals(conn: Connection) -> list[dict]:
    rows = [
        dict(r)
        for r in conn.execute(
            select(deals).order_by(
                asc(deals.c.stage), asc(deals.c.position), asc(deals.c.id)
            )
        )
        .mappings()
        .all()
    ]
    stage_order = {stage: idx for idx, stage in enumerate(DEAL_STAGES)}
    rows.sort(key=lambda r: (stage_order.get(r["stage"], 99), r["position"], r["id"]))
    return _enrich_deals(conn, rows)


def get_deal(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    if not row:
        raise NotFoundError("Deal not found")

    today = local_today_iso()
    enriched = _enrich_deals(conn, [dict(row)], today)[0]

    org_row = (
        conn.execute(
            select(
                organizations.c.id, organizations.c.name, organizations.c.industry
            ).where(organizations.c.id == row["organization_id"])
        )
        .mappings()
        .one()
    )
    contact_summary = None
    if row["contact_id"] is not None:
        c_row = (
            conn.execute(
                select(
                    contacts.c.id,
                    contacts.c.name,
                    contacts.c.email,
                    contacts.c.job_title,
                    contacts.c.status,
                ).where(contacts.c.id == row["contact_id"])
            )
            .mappings()
            .first()
        )
        if c_row:
            contact_summary = dict(c_row)

    act_rows = [
        dict(r)
        for r in conn.execute(
            select(activities)
            .where(activities.c.deal_id == deal_id)
            .order_by(desc(activities.c.occurred_at), desc(activities.c.id))
        )
        .mappings()
        .all()
    ]
    timeline = enrich_activities(conn, act_rows, today)

    return {
        **enriched,
        "organization": dict(org_row),
        "contact": contact_summary,
        "timeline": timeline,
    }


def create_deal(conn: Connection, data: dict) -> dict:
    stage = data["stage"]
    if stage not in DEAL_STAGES:
        raise BusinessRuleError("Invalid deal stage")
    org_id = int(data["organization_id"])
    contact_id = data.get("contact_id")
    _validate_org_and_contact(conn, org_id, contact_id)

    probability = (
        int(data["probability"])
        if data.get("probability") is not None
        else STAGE_DEFAULT_PROBABILITY[stage]
    )
    max_pos = conn.execute(
        select(func.max(deals.c.position)).where(deals.c.stage == stage)
    ).scalar_one()
    next_pos = 0 if max_pos is None else int(max_pos) + 1

    close_date = clean_optional(data.get("close_date"))
    if close_date is None and stage in CLOSED_STAGES:
        close_date = local_today_iso()

    now = utc_now_iso()
    values = {
        "name": data["name"].strip(),
        "organization_id": org_id,
        "contact_id": contact_id,
        "stage": stage,
        "value": int(data["value"]),
        "probability": probability,
        "close_date": close_date,
        "position": next_pos,
        "created_at": now,
        "updated_at": now,
    }
    res = conn.execute(insert(deals).values(**values))
    new_id = inserted_id(res)
    row = conn.execute(select(deals).where(deals.c.id == new_id)).mappings().one()
    return _enrich_deals(conn, [dict(row)])[0]


def update_deal(conn: Connection, deal_id: int, data: dict) -> dict:
    current = (
        conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    )
    if not current:
        raise NotFoundError("Deal not found")

    next_org_id = (
        int(data["organization_id"])
        if "organization_id" in data and data["organization_id"] is not None
        else int(current["organization_id"])
    )
    next_contact_id = (
        data["contact_id"] if "contact_id" in data else current["contact_id"]
    )
    _validate_org_and_contact(conn, next_org_id, next_contact_id)

    updates: dict = {}
    if "name" in data and data["name"] is not None:
        updates["name"] = data["name"].strip()
    if "organization_id" in data and data["organization_id"] is not None:
        updates["organization_id"] = next_org_id
    if "contact_id" in data:
        updates["contact_id"] = next_contact_id
    if "value" in data and data["value"] is not None:
        updates["value"] = int(data["value"])

    old_stage = current["stage"]
    new_stage = (
        data["stage"] if ("stage" in data and data["stage"] is not None) else old_stage
    )
    if new_stage not in DEAL_STAGES:
        raise BusinessRuleError("Invalid deal stage")
    stage_changed = new_stage != old_stage

    if stage_changed:
        updates["stage"] = new_stage
        if "probability" in data and data["probability"] is not None:
            updates["probability"] = int(data["probability"])
        else:
            updates["probability"] = STAGE_DEFAULT_PROBABILITY[new_stage]

        if "close_date" in data:
            updates["close_date"] = clean_optional(data["close_date"])
        elif new_stage in CLOSED_STAGES:
            updates["close_date"] = local_today_iso()

        max_pos = conn.execute(
            select(func.max(deals.c.position)).where(deals.c.stage == new_stage)
        ).scalar_one()
        updates["position"] = 0 if max_pos is None else int(max_pos) + 1
    else:
        if "probability" in data and data["probability"] is not None:
            updates["probability"] = int(data["probability"])
        if "close_date" in data:
            updates["close_date"] = clean_optional(data["close_date"])

    if updates:
        updates["updated_at"] = utc_now_iso()
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**updates))

    if stage_changed:
        compact_stage_positions(conn, old_stage)
        insert_stage_change(conn, deal_id, old_stage, new_stage)

    row = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().one()
    return _enrich_deals(conn, [dict(row)])[0]


def move_deal(
    conn: Connection, deal_id: int, target_stage: str, target_position: int
) -> dict:
    if target_stage not in DEAL_STAGES:
        raise BusinessRuleError("Invalid deal stage")

    current = (
        conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    )
    if not current:
        raise NotFoundError("Deal not found")

    old_stage = current["stage"]
    stage_changed = target_stage != old_stage
    now = utc_now_iso()

    # Load destination stage IDs excluding the moved deal
    dest_ids = [
        r[0]
        for r in conn.execute(
            select(deals.c.id)
            .where(and_(deals.c.stage == target_stage, deals.c.id != deal_id))
            .order_by(asc(deals.c.position), asc(deals.c.id))
        )
    ]
    clamped = max(0, min(int(target_position), len(dest_ids)))
    dest_ids.insert(clamped, deal_id)

    deal_updates: dict = {
        "stage": target_stage,
        "position": clamped,
        "updated_at": now,
    }
    if stage_changed:
        deal_updates["probability"] = STAGE_DEFAULT_PROBABILITY[target_stage]
        if target_stage in CLOSED_STAGES:
            deal_updates["close_date"] = local_today_iso()

    conn.execute(update(deals).where(deals.c.id == deal_id).values(**deal_updates))

    for idx, did in enumerate(dest_ids):
        conn.execute(update(deals).where(deals.c.id == did).values(position=idx))

    if stage_changed:
        compact_stage_positions(conn, old_stage)
        insert_stage_change(conn, deal_id, old_stage, target_stage)

    updated_row = (
        conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().one()
    )
    return {
        "deal": _enrich_deals(conn, [dict(updated_row)])[0],
        "board_summary": get_board_summary(conn),
    }


def get_deal_delete_impact(conn: Connection, deal_id: int) -> dict:
    exists = conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first()
    if not exists:
        raise NotFoundError("Deal not found")

    activities_to_delete = int(
        conn.execute(
            select(func.count(activities.c.id)).where(
                and_(
                    activities.c.deal_id == deal_id,
                    activities.c.contact_id.is_(None),
                )
            )
        ).scalar_one()
    )
    activities_to_unlink = int(
        conn.execute(
            select(func.count(activities.c.id)).where(
                and_(
                    activities.c.deal_id == deal_id,
                    activities.c.contact_id.is_not(None),
                )
            )
        ).scalar_one()
    )
    return {
        "activities_to_delete": activities_to_delete,
        "activities_to_unlink": activities_to_unlink,
    }


def delete_deal(conn: Connection, deal_id: int) -> None:
    current = (
        conn.execute(select(deals.c.id, deals.c.stage).where(deals.c.id == deal_id))
        .mappings()
        .first()
    )
    if not current:
        raise NotFoundError("Deal not found")

    now = utc_now_iso()
    conn.execute(
        update(activities)
        .where(
            and_(
                activities.c.deal_id == deal_id,
                activities.c.contact_id.is_not(None),
            )
        )
        .values(deal_id=None, updated_at=now)
    )
    conn.execute(
        delete(activities).where(
            and_(
                activities.c.deal_id == deal_id,
                activities.c.contact_id.is_(None),
            )
        )
    )
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    compact_stage_positions(conn, current["stage"])
