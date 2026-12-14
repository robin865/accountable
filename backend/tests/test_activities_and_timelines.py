from __future__ import annotations

from datetime import date, timedelta


def test_activity_crud_system_readonly_and_deduplicated_contact_timeline(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Timeline Co"}).json()
    c = empty_client.post(
        "/api/contacts", json={"name": "Pat Rivera", "organization_id": org["id"]}
    ).json()
    d = empty_client.post(
        "/api/deals",
        json={
            "name": "Timeline Deal",
            "organization_id": org["id"],
            "contact_id": c["id"],
            "stage": "New",
            "value": 15000,
        },
    ).json()

    # Must have at least one link
    assert (
        empty_client.post(
            "/api/activities", json={"type": "note", "description": "Orphan"}
        ).status_code
        == 422
    )
    # Invalid calendar follow_up_date and invalid occurred_at rejected
    assert (
        empty_client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": c["id"],
                "description": "Bad follow-up",
                "follow_up_date": "2026-02-31",
            },
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": c["id"],
                "description": "Bad timestamp",
                "occurred_at": "not-a-timestamp",
            },
        ).status_code
        == 422
    )

    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    a1 = empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": c["id"],
            "description": "Direct call",
            "occurred_at": "2026-12-01T10:00:00Z",
            "follow_up_date": tomorrow,
        },
    ).json()
    a2 = empty_client.post(
        "/api/activities",
        json={
            "type": "email",
            "contact_id": c["id"],
            "deal_id": d["id"],
            "description": "Dual-linked quote",
            "occurred_at": "2026-12-02T10:00:00Z",
        },
    ).json()
    a3 = empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "deal_id": d["id"],
            "description": "Deal-only note",
            "occurred_at": "2026-12-03T10:00:00Z",
        },
    ).json()

    # Move deal to trigger read-only stage_change entry
    empty_client.post(
        f"/api/deals/{d['id']}/move", json={"stage": "Qualified", "position": 0}
    )

    # Contact timeline should have all 4 items, deduplicated, newest first
    c_timeline = empty_client.get(f"/api/contacts/{c['id']}").json()["timeline"]
    assert len(c_timeline) == 4
    assert c_timeline[0]["type"] == "stage_change"
    assert c_timeline[0]["is_system"] is True
    assert [item["id"] for item in c_timeline[1:]] == [a3["id"], a2["id"], a1["id"]]

    # System stage_change entry cannot be edited or deleted
    sys_id = c_timeline[0]["id"]
    assert (
        empty_client.patch(
            f"/api/activities/{sys_id}", json={"description": "Hacked"}
        ).status_code
        == 400
    )
    assert empty_client.delete(f"/api/activities/{sys_id}").status_code == 400

    # Blank occurred_at on PATCH rejected
    assert (
        empty_client.patch(
            f"/api/activities/{a1['id']}", json={"occurred_at": "   "}
        ).status_code
        == 422
    )

    # User activity can be edited, marked done, and deleted
    toggled = empty_client.patch(
        f"/api/activities/{a1['id']}",
        json={"is_done": True, "description": "Updated call"},
    ).json()
    assert toggled["is_done"] is True
    assert toggled["description"] == "Updated call"

    assert empty_client.delete(f"/api/activities/{a3['id']}").status_code == 204
    assert len(empty_client.get(f"/api/contacts/{c['id']}").json()["timeline"]) == 3


def test_organization_rolled_up_timeline_and_global_activities_filters(empty_client):
    org_a = empty_client.post(
        "/api/organizations", json={"name": "Alpha Logistics"}
    ).json()
    org_b = empty_client.post("/api/organizations", json={"name": "Beta Health"}).json()

    ca1 = empty_client.post(
        "/api/contacts", json={"name": "Alice Ward", "organization_id": org_a["id"]}
    ).json()
    ca2 = empty_client.post(
        "/api/contacts", json={"name": "Aaron Cole", "organization_id": org_a["id"]}
    ).json()
    cb1 = empty_client.post(
        "/api/contacts", json={"name": "Beth Kim", "organization_id": org_b["id"]}
    ).json()

    da = empty_client.post(
        "/api/deals",
        json={
            "name": "Alpha Fleet Deal",
            "organization_id": org_a["id"],
            "contact_id": ca1["id"],
            "stage": "New",
            "value": 30000,
        },
    ).json()
    db = empty_client.post(
        "/api/deals",
        json={
            "name": "Beta Clinic Deal",
            "organization_id": org_b["id"],
            "contact_id": cb1["id"],
            "stage": "Qualified",
            "value": 20000,
        },
    ).json()

    yesterday = (date.today() - timedelta(days=1)).isoformat()
    tomorrow = (date.today() + timedelta(days=2)).isoformat()

    # Alpha contact-only (overdue follow-up), dual-linked (completed follow-up), deal-only, and stage_change
    a_contact = empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": ca2["id"],
            "description": "Warehouse tour notes",
            "occurred_at": "2026-12-01T09:00:00Z",
            "follow_up_date": yesterday,
            "is_done": False,
        },
    ).json()
    a_dual = empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": ca1["id"],
            "deal_id": da["id"],
            "description": "Reviewed fleet pricing",
            "occurred_at": "2026-12-02T09:00:00Z",
            "follow_up_date": tomorrow,
            "is_done": True,
        },
    ).json()
    a_deal = empty_client.post(
        "/api/activities",
        json={
            "type": "email",
            "deal_id": da["id"],
            "description": "Sent security questionnaire",
            "occurred_at": "2026-12-03T09:00:00Z",
            "follow_up_date": tomorrow,
            "is_done": False,
        },
    ).json()
    empty_client.post(
        f"/api/deals/{da['id']}/move", json={"stage": "Proposal", "position": 0}
    )

    # Beta activity (must NOT appear in Alpha's rolled-up timeline)
    b_act = empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": cb1["id"],
            "deal_id": db["id"],
            "description": "Clinic intake sync",
            "occurred_at": "2026-12-04T09:00:00Z",
        },
    ).json()

    # Organization rolled-up timeline for Alpha: 4 items, deduplicated, newest first
    alpha_detail = empty_client.get(f"/api/organizations/{org_a['id']}").json()
    alpha_tl = alpha_detail["timeline"]
    assert len(alpha_tl) == 4
    assert alpha_tl[0]["type"] == "stage_change"
    assert [item["id"] for item in alpha_tl[1:]] == [
        a_deal["id"],
        a_dual["id"],
        a_contact["id"],
    ]
    assert all(item["organization_id"] == org_a["id"] for item in alpha_tl)
    assert all(item["organization_name"] == "Alpha Logistics" for item in alpha_tl)

    # Global /api/activities returns all 5 newest first
    all_acts = empty_client.get("/api/activities").json()
    assert len(all_acts) == 5

    # Filter by type
    calls = empty_client.get("/api/activities?type=call").json()
    assert {c["id"] for c in calls} == {a_dual["id"], b_act["id"]}

    stages = empty_client.get("/api/activities?type=stage_change").json()
    assert len(stages) == 1
    assert stages[0]["deal_id"] == da["id"]

    # Filter by organization_id
    beta_acts = empty_client.get(
        f"/api/activities?organization_id={org_b['id']}"
    ).json()
    assert [x["id"] for x in beta_acts] == [b_act["id"]]

    # Filter by follow_up status
    open_fu = empty_client.get("/api/activities?follow_up=open").json()
    assert {x["id"] for x in open_fu} == {a_contact["id"], a_deal["id"]}

    overdue_fu = empty_client.get("/api/activities?follow_up=overdue").json()
    assert [x["id"] for x in overdue_fu] == [a_contact["id"]]

    done_fu = empty_client.get("/api/activities?follow_up=done").json()
    assert [x["id"] for x in done_fu] == [a_dual["id"]]

    # Search q across description and organization name
    by_org_name = empty_client.get("/api/activities?q=beta%20health").json()
    assert [x["id"] for x in by_org_name] == [b_act["id"]]

    by_desc = empty_client.get("/api/activities?q=questionnaire").json()
    assert [x["id"] for x in by_desc] == [a_deal["id"]]

    # Invalid filter values rejected with 400
    assert empty_client.get("/api/activities?type=bogus").status_code == 400
    assert empty_client.get("/api/activities?follow_up=bogus").status_code == 400
