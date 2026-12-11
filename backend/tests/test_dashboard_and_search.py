from __future__ import annotations

from datetime import date, timedelta


def test_dashboard_metrics_and_inline_followup_completion(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Dash Corp"}).json()
    c = empty_client.post(
        "/api/contacts", json={"name": "Dana Brooks", "organization_id": org["id"]}
    ).json()

    today = date.today()
    yesterday = (today - timedelta(days=1)).isoformat()
    tomorrow = (today + timedelta(days=1)).isoformat()

    empty_client.post(
        "/api/deals",
        json={
            "name": "Open A",
            "organization_id": org["id"],
            "stage": "Proposal",
            "value": 20000,
            "close_date": yesterday,
        },
    )
    empty_client.post(
        "/api/deals",
        json={
            "name": "Won Recent",
            "organization_id": org["id"],
            "stage": "Won",
            "value": 35000,
            "close_date": today.isoformat(),
        },
    )
    fu_overdue = empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": c["id"],
            "description": "Late call",
            "follow_up_date": yesterday,
        },
    ).json()
    empty_client.post(
        "/api/activities",
        json={
            "type": "email",
            "contact_id": c["id"],
            "description": "Today email",
            "follow_up_date": today.isoformat(),
        },
    )
    empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": c["id"],
            "description": "Future note",
            "follow_up_date": tomorrow,
        },
    )

    dash = empty_client.get("/api/dashboard").json()
    assert dash["kpis"]["open_pipeline_value"] == 20000
    assert dash["kpis"]["open_expected_revenue"] == 10000
    assert dash["kpis"]["overdue_open_deals"] == 1
    assert dash["kpis"]["won_revenue_12m"] == 35000
    assert dash["kpis"]["won_deals_12m"] == 1
    assert dash["kpis"]["open_follow_ups"] == 3
    assert dash["kpis"]["overdue_follow_ups"] == 1
    assert dash["kpis"]["due_today_follow_ups"] == 1
    assert len(dash["monthly_won"]) == 12
    assert dash["monthly_won"][-1]["revenue_won"] == 35000
    assert [s["stage"] for s in dash["sales_funnel"]] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
    ]
    assert [f["description"] for f in dash["open_follow_ups"]] == [
        "Late call",
        "Today email",
        "Future note",
    ]

    # Mark overdue follow-up done
    empty_client.patch(f"/api/activities/{fu_overdue['id']}", json={"is_done": True})
    dash2 = empty_client.get("/api/dashboard").json()
    assert dash2["kpis"]["open_follow_ups"] == 2
    assert dash2["kpis"]["overdue_follow_ups"] == 0


def test_global_search_grouped_case_insensitive(client):
    empty = client.get("/api/search?q=   ").json()
    assert empty == {"organizations": [], "contacts": [], "deals": []}

    hit_org = client.get("/api/search?q=logistics").json()
    assert any(o["name"] == "Northstar Logistics" for o in hit_org["organizations"])

    hit_contact = client.get("/api/search?q=elena").json()
    assert any(c["name"] == "Elena Vasquez" for c in hit_contact["contacts"])

    hit_deal = client.get("/api/search?q=telemetry").json()
    assert any(d["name"] == "Warehouse Telemetry Rollout" for d in hit_deal["deals"])


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}
