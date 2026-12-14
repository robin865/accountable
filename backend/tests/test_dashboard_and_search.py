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

    # SQL LIKE wildcard characters are matched literally, not as wildcards
    wildcard_pct = client.get("/api/search?q=%25").json()
    assert wildcard_pct == {"organizations": [], "contacts": [], "deals": []}
    wildcard_under = client.get("/api/search?q=_").json()
    assert wildcard_under == {"organizations": [], "contacts": [], "deals": []}


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_not_found_and_year_boundary_monthly_won(empty_client):
    # Missing IDs return 404 cleanly across all resources
    assert empty_client.get("/api/organizations/99999").status_code == 404
    assert empty_client.get("/api/contacts/99999").status_code == 404
    assert empty_client.get("/api/deals/99999").status_code == 404
    assert (
        empty_client.patch("/api/activities/99999", json={"is_done": True}).status_code
        == 404
    )
    assert (
        empty_client.post(
            "/api/deals/99999/move", json={"stage": "Won", "position": 0}
        ).status_code
        == 404
    )

    # Year-boundary 12-month won rollup (Mar 2025 .. Feb 2026) excludes Jan 2025
    org = empty_client.post("/api/organizations", json={"name": "Boundary Co"}).json()
    for name, close_date, value in [
        ("Too Old Won", "2025-01-20", 99000),
        ("Prior Year Dec Won", "2025-12-10", 40000),
        ("Current Year Feb Won", "2026-02-05", 25000),
    ]:
        empty_client.post(
            "/api/deals",
            json={
                "name": name,
                "organization_id": org["id"],
                "stage": "Won",
                "value": value,
                "close_date": close_date,
            },
        )

    from backend.app.db import get_engine
    from backend.app.services.dashboard import get_dashboard

    with get_engine().connect() as conn:
        dash = get_dashboard(conn, today_date=date(2026, 2, 15))

    months = [m["month"] for m in dash["monthly_won"]]
    assert months[0] == "2025-03"
    assert months[-1] == "2026-02"
    assert len(months) == 12
    assert dash["kpis"]["won_deals_12m"] == 2
    assert dash["kpis"]["won_revenue_12m"] == 65000
    by_month = {m["month"]: m for m in dash["monthly_won"]}
    assert by_month["2025-12"]["revenue_won"] == 40000
    assert by_month["2026-02"]["revenue_won"] == 25000


def test_unhandled_server_error_returns_json_detail():
    from fastapi.testclient import TestClient

    from backend.app.main import create_app

    app = create_app()

    @app.get("/api/_boom")
    def boom():
        raise RuntimeError("boom")

    with TestClient(app, raise_server_exceptions=False) as tc:
        resp = tc.get("/api/_boom")
    assert resp.status_code == 500
    assert resp.json() == {"detail": "Internal server error"}
