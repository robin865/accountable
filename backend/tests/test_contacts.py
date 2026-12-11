from __future__ import annotations


def test_contact_crud_status_filter_and_optional_org(empty_client):
    org1 = empty_client.post("/api/organizations", json={"name": "Org One"}).json()
    org2 = empty_client.post("/api/organizations", json={"name": "Org Two"}).json()

    # Standalone contact (no organization), default status = lead
    c_solo = empty_client.post(
        "/api/contacts", json={"name": "Solo Lead", "email": "solo@example.com"}
    ).json()
    assert c_solo["organization_id"] is None
    assert c_solo["status"] == "lead"

    # Duplicate email allowed
    c_dup = empty_client.post(
        "/api/contacts",
        json={
            "name": "Solo Two",
            "email": "SOLO@example.com",
            "organization_id": org1["id"],
            "status": "customer",
        },
    ).json()
    assert c_dup["status"] == "customer"

    leads = empty_client.get("/api/contacts?status=lead").json()
    assert [c["id"] for c in leads] == [c_solo["id"]]

    # Link c_dup to a deal under org1, then change c_dup's organization to org2 -> deal must unlink
    deal = empty_client.post(
        "/api/deals",
        json={
            "name": "Org One Deal",
            "organization_id": org1["id"],
            "contact_id": c_dup["id"],
            "stage": "Qualified",
            "value": 20000,
        },
    ).json()
    assert deal["contact_id"] == c_dup["id"]

    upd = empty_client.patch(
        f"/api/contacts/{c_dup['id']}", json={"organization_id": org2["id"]}
    )
    assert upd.status_code == 200
    deal_after = empty_client.get(f"/api/deals/{deal['id']}").json()
    assert deal_after["contact_id"] is None

    # Link c_dup to an org2 deal, then clear organization_id to None -> deal must unlink too
    deal2 = empty_client.post(
        "/api/deals",
        json={
            "name": "Org Two Deal",
            "organization_id": org2["id"],
            "contact_id": c_dup["id"],
            "stage": "Proposal",
            "value": 15000,
        },
    ).json()
    assert deal2["contact_id"] == c_dup["id"]

    upd_none = empty_client.patch(
        f"/api/contacts/{c_dup['id']}", json={"organization_id": None}
    )
    assert upd_none.status_code == 200
    assert empty_client.get(f"/api/deals/{deal2['id']}").json()["contact_id"] is None


def test_contact_delete_unlinks_deals_and_preserves_dual_activities(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Alpha Co"}).json()
    c = empty_client.post(
        "/api/contacts", json={"name": "Jane Doe", "organization_id": org["id"]}
    ).json()
    deal = empty_client.post(
        "/api/deals",
        json={
            "name": "Alpha Deal",
            "organization_id": org["id"],
            "contact_id": c["id"],
            "stage": "Proposal",
            "value": 40000,
        },
    ).json()

    # 1 contact-only activity (should delete) + 1 dual-linked activity (should stay on deal)
    empty_client.post(
        "/api/activities",
        json={"type": "note", "contact_id": c["id"], "description": "Contact only"},
    )
    shared = empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": c["id"],
            "deal_id": deal["id"],
            "description": "Shared call",
        },
    ).json()

    impact = empty_client.get(f"/api/contacts/{c['id']}/delete-impact").json()
    assert impact == {
        "deals_to_unlink": 1,
        "activities_to_delete": 1,
        "activities_to_unlink": 1,
    }

    assert empty_client.delete(f"/api/contacts/{c['id']}").status_code == 204

    deal_detail = empty_client.get(f"/api/deals/{deal['id']}").json()
    assert deal_detail["contact_id"] is None
    assert len(deal_detail["timeline"]) == 1
    assert deal_detail["timeline"][0]["id"] == shared["id"]
    assert deal_detail["timeline"][0]["contact_id"] is None
    assert deal_detail["timeline"][0]["deal_id"] == deal["id"]
