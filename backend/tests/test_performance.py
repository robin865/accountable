from __future__ import annotations

import time
from datetime import date, timedelta

from sqlalchemy import insert

from backend.app.db import get_engine
from backend.app.services.common import utc_now_iso
from backend.app.tables import (
    DEAL_STAGES,
    STAGE_DEFAULT_PROBABILITY,
    activities,
    contacts,
    deals,
    organizations,
)


def test_scale_and_latency_with_500_deals_and_2000_activities(empty_client):
    """Ensure core endpoints stay fast and accurate at realistic multi-year CRM scale."""
    now = utc_now_iso()
    today = date.today()

    with get_engine().begin() as conn:
        org_rows = [
            {
                "name": f"Scale Organization {i:03d}",
                "website": f"https://scale{i}.example",
                "industry": "Software" if i % 2 == 0 else "Logistics",
                "notes": None,
                "created_at": now,
                "updated_at": now,
            }
            for i in range(50)
        ]
        conn.execute(insert(organizations), org_rows)
        org_ids = [
            r[0]
            for r in conn.execute(
                organizations.select().with_only_columns(organizations.c.id)
            ).all()
        ]

        statuses = ("lead", "qualified", "customer")
        contact_rows = [
            {
                "name": f"Scale Contact {i:03d}",
                "email": f"contact{i}@scale.example",
                "phone": None,
                "job_title": "Manager",
                "organization_id": org_ids[i % len(org_ids)],
                "status": statuses[i % len(statuses)],
                "created_at": now,
                "updated_at": now,
            }
            for i in range(250)
        ]
        conn.execute(insert(contacts), contact_rows)
        contact_pairs = conn.execute(
            contacts.select().with_only_columns(
                contacts.c.id, contacts.c.organization_id
            )
        ).all()

        stage_positions = {s: 0 for s in DEAL_STAGES}
        deal_rows = []
        for i in range(500):
            stage = DEAL_STAGES[i % len(DEAL_STAGES)]
            contact_id, org_id = contact_pairs[i % len(contact_pairs)]
            offset_days = -(i % 300) if stage in ("Won", "Lost") else ((i % 90) - 15)
            deal_rows.append(
                {
                    "name": f"Scale Deal {i:04d}",
                    "organization_id": org_id,
                    "contact_id": contact_id,
                    "value": 5000 + (i % 20) * 1000,
                    "stage": stage,
                    "probability": STAGE_DEFAULT_PROBABILITY[stage],
                    "close_date": (today + timedelta(days=offset_days)).isoformat(),
                    "position": stage_positions[stage],
                    "created_at": now,
                    "updated_at": now,
                }
            )
            stage_positions[stage] += 1
        conn.execute(insert(deals), deal_rows)
        deal_ids = [
            r[0]
            for r in conn.execute(deals.select().with_only_columns(deals.c.id)).all()
        ]

        act_types = ("note", "call", "email")
        activity_rows = []
        for i in range(2000):
            has_followup = i % 10 == 0
            fu_date = (
                (today + timedelta(days=(i % 30) - 10)).isoformat()
                if has_followup
                else None
            )
            activity_rows.append(
                {
                    "type": act_types[i % len(act_types)],
                    "is_system": False,
                    "contact_id": contact_pairs[i % len(contact_pairs)][0],
                    "deal_id": deal_ids[i % len(deal_ids)],
                    "description": f"Scale activity entry {i:04d}",
                    "occurred_at": now,
                    "follow_up_date": fu_date,
                    "is_done": (i % 20 == 0) if has_followup else False,
                    "created_at": now,
                    "updated_at": now,
                }
            )
        conn.execute(insert(activities), activity_rows)

    # Warm one call? No, measure cold endpoint latency directly.
    t0 = time.perf_counter()
    dash_res = empty_client.get("/api/dashboard")
    dash_ms = (time.perf_counter() - t0) * 1000
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert len(dash["recent_activities"]) == 10
    assert dash["kpis"]["open_follow_ups"] == 100
    assert dash["kpis"]["open_deal_count"] > 300
    assert dash_ms < 500, f"/api/dashboard took {dash_ms:.1f}ms (budget < 500ms)"

    t1 = time.perf_counter()
    deals_res = empty_client.get("/api/deals")
    deals_ms = (time.perf_counter() - t1) * 1000
    assert deals_res.status_code == 200
    assert len(deals_res.json()) == 500
    assert deals_ms < 500, f"/api/deals took {deals_ms:.1f}ms (budget < 500ms)"

    t2 = time.perf_counter()
    search_res = empty_client.get("/api/search?q=Scale")
    search_ms = (time.perf_counter() - t2) * 1000
    assert search_res.status_code == 200
    payload = search_res.json()
    assert len(payload["organizations"]) > 0
    assert len(payload["contacts"]) > 0
    assert len(payload["deals"]) > 0
    assert search_ms < 500, f"/api/search took {search_ms:.1f}ms (budget < 500ms)"
