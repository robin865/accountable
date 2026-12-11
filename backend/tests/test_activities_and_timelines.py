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
    empty_client.post(f"/api/deals/{d['id']}/move", json={"stage": "Qualified", "position": 0})

    # Contact timeline should have all 4 items, deduplicated, newest first
    c_timeline = empty_client.get(f"/api/contacts/{c['id']}").json()["timeline"]
    assert len(c_timeline) == 4
    assert c_timeline[0]["type"] == "stage_change"
    assert c_timeline[0]["is_system"] is True
    assert [item["id"] for item in c_timeline[1:]] == [a3["id"], a2["id"], a1["id"]]

    # System stage_change entry cannot be edited or deleted
    sys_id = c_timeline[0]["id"]
    assert (
        empty_client.patch(f"/api/activities/{sys_id}", json={"description": "Hacked"}).status_code
        == 400
    )
    assert empty_client.delete(f"/api/activities/{sys_id}").status_code == 400

    # User activity can be edited, marked done, and deleted
    toggled = empty_client.patch(
        f"/api/activities/{a1['id']}", json={"is_done": True, "description": "Updated call"}
    ).json()
    assert toggled["is_done"] is True
    assert toggled["description"] == "Updated call"

    assert empty_client.delete(f"/api/activities/{a3['id']}").status_code == 204
    assert len(empty_client.get(f"/api/contacts/{c['id']}").json()["timeline"]) == 3
