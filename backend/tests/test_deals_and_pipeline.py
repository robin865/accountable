from __future__ import annotations

from datetime import date, timedelta


def test_deal_validation_stage_defaults_and_overdue(empty_client):
    org1 = empty_client.post("/api/organizations", json={"name": "Org A"}).json()
    org2 = empty_client.post("/api/organizations", json={"name": "Org B"}).json()
    c_org2 = empty_client.post(
        "/api/contacts",
        json={"name": "Wrong Org Contact", "organization_id": org2["id"]},
    ).json()

    # Negative value rejected
    assert (
        empty_client.post(
            "/api/deals",
            json={
                "name": "Bad",
                "organization_id": org1["id"],
                "stage": "New",
                "value": -10,
            },
        ).status_code
        == 422
    )
    # Probability > 100 rejected
    assert (
        empty_client.post(
            "/api/deals",
            json={
                "name": "Bad",
                "organization_id": org1["id"],
                "stage": "New",
                "value": 100,
                "probability": 105,
            },
        ).status_code
        == 422
    )
    # Invalid calendar date rejected
    assert (
        empty_client.post(
            "/api/deals",
            json={
                "name": "Bad Date",
                "organization_id": org1["id"],
                "stage": "New",
                "value": 1000,
                "close_date": "2026-02-31",
            },
        ).status_code
        == 422
    )
    # Contact from different org rejected
    assert (
        empty_client.post(
            "/api/deals",
            json={
                "name": "Mismatch",
                "organization_id": org1["id"],
                "contact_id": c_org2["id"],
                "stage": "New",
                "value": 1000,
            },
        ).status_code
        == 400
    )

    today = date.today()
    yesterday = (today - timedelta(days=1)).isoformat()
    today_str = today.isoformat()

    d_overdue = empty_client.post(
        "/api/deals",
        json={
            "name": "Late Deal",
            "organization_id": org1["id"],
            "stage": "Proposal",
            "value": 20000,
            "close_date": yesterday,
        },
    ).json()
    assert d_overdue["probability"] == 50
    assert d_overdue["expected_revenue"] == 10000
    assert d_overdue["is_overdue"] is True

    d_today = empty_client.post(
        "/api/deals",
        json={
            "name": "Due Today Deal",
            "organization_id": org1["id"],
            "stage": "Proposal",
            "value": 10000,
            "close_date": today_str,
        },
    ).json()
    assert d_today["is_overdue"] is False

    d_nodate = empty_client.post(
        "/api/deals",
        json={
            "name": "No Date",
            "organization_id": org1["id"],
            "stage": "New",
            "value": 5000,
        },
    ).json()
    assert d_nodate["is_overdue"] is False

    # Manual probability preserved when stage does not change
    patched = empty_client.patch(
        f"/api/deals/{d_overdue['id']}", json={"probability": 65, "value": 22000}
    ).json()
    assert patched["probability"] == 65
    assert patched["expected_revenue"] == 14300

    # Half-up expected revenue rounding matches frontend Math.round (50 * 25% = 12.5 -> 13)
    d_half = empty_client.post(
        "/api/deals",
        json={
            "name": "Half Up Deal",
            "organization_id": org1["id"],
            "stage": "Qualified",
            "value": 50,
        },
    ).json()
    assert d_half["expected_revenue"] == 13


def test_pipeline_move_reordering_stage_changes_and_reopen(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Pipe Org"}).json()
    d1 = empty_client.post(
        "/api/deals",
        json={
            "name": "Deal 1",
            "organization_id": org["id"],
            "stage": "New",
            "value": 10000,
        },
    ).json()
    d2 = empty_client.post(
        "/api/deals",
        json={
            "name": "Deal 2",
            "organization_id": org["id"],
            "stage": "New",
            "value": 20000,
        },
    ).json()
    d3 = empty_client.post(
        "/api/deals",
        json={
            "name": "Deal 3",
            "organization_id": org["id"],
            "stage": "New",
            "value": 30000,
        },
    ).json()
    assert [d1["position"], d2["position"], d3["position"]] == [0, 1, 2]

    # Intra-column reorder: move d3 to index 0 (no stage_change activity logged)
    res_reorder = empty_client.post(
        f"/api/deals/{d3['id']}/move", json={"stage": "New", "position": 0}
    )
    assert res_reorder.status_code == 200
    deals_new = [
        d for d in empty_client.get("/api/deals").json() if d["stage"] == "New"
    ]
    assert [d["id"] for d in deals_new] == [d3["id"], d1["id"], d2["id"]]
    assert [d["position"] for d in deals_new] == [0, 1, 2]
    assert empty_client.get(f"/api/deals/{d3['id']}").json()["timeline"] == []

    # Cross-column move to Won: probability -> 100, close_date -> today, stage_change logged
    today_str = date.today().isoformat()
    res_won = empty_client.post(
        f"/api/deals/{d2['id']}/move", json={"stage": "Won", "position": 0}
    ).json()
    assert res_won["deal"]["stage"] == "Won"
    assert res_won["deal"]["probability"] == 100
    assert res_won["deal"]["close_date"] == today_str
    assert res_won["board_summary"]["open_pipeline_value"] == 40000

    # Reopen from Won back to Negotiation: probability -> 75, close_date preserved
    res_reopen = empty_client.post(
        f"/api/deals/{d2['id']}/move", json={"stage": "Negotiation", "position": 0}
    ).json()
    assert res_reopen["deal"]["probability"] == 75
    assert res_reopen["deal"]["close_date"] == today_str

    timeline = empty_client.get(f"/api/deals/{d2['id']}").json()["timeline"]
    assert len(timeline) == 2
    assert timeline[0]["description"] == "Moved from Won to Negotiation"
    assert timeline[0]["is_system"] is True
    assert timeline[1]["description"] == "Moved from New to Won"


def test_deal_delete_preserves_dual_activities_and_compacts_positions(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Del Org"}).json()
    c = empty_client.post(
        "/api/contacts", json={"name": "Sam Cole", "organization_id": org["id"]}
    ).json()
    d1 = empty_client.post(
        "/api/deals",
        json={
            "name": "First",
            "organization_id": org["id"],
            "contact_id": c["id"],
            "stage": "New",
            "value": 5000,
        },
    ).json()
    d2 = empty_client.post(
        "/api/deals",
        json={
            "name": "Second",
            "organization_id": org["id"],
            "stage": "New",
            "value": 8000,
        },
    ).json()

    empty_client.post(
        "/api/activities",
        json={"type": "note", "deal_id": d1["id"], "description": "Deal only"},
    )
    shared = empty_client.post(
        "/api/activities",
        json={
            "type": "email",
            "contact_id": c["id"],
            "deal_id": d1["id"],
            "description": "Shared email",
        },
    ).json()

    impact = empty_client.get(f"/api/deals/{d1['id']}/delete-impact").json()
    assert impact == {"activities_to_delete": 1, "activities_to_unlink": 1}

    assert empty_client.delete(f"/api/deals/{d1['id']}").status_code == 204
    remaining = empty_client.get("/api/deals").json()
    assert len(remaining) == 1
    assert remaining[0]["id"] == d2["id"]
    assert remaining[0]["position"] == 0

    contact_detail = empty_client.get(f"/api/contacts/{c['id']}").json()
    assert len(contact_detail["timeline"]) == 1
    assert contact_detail["timeline"][0]["id"] == shared["id"]
    assert contact_detail["timeline"][0]["deal_id"] is None
