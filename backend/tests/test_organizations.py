from __future__ import annotations


def test_organization_crud_and_computed_counts(empty_client):
    res = empty_client.post(
        "/api/organizations",
        json={
            "name": "  Acme Robotics  ",
            "website": "https://acme.example",
            "industry": "Manufacturing",
            "notes": "Key account",
        },
    )
    assert res.status_code == 201
    org = res.json()
    assert org["name"] == "Acme Robotics"
    assert org["contact_count"] == 0
    assert org["open_deal_value"] == 0

    # Blank name rejected
    bad = empty_client.post("/api/organizations", json={"name": "   "})
    assert bad.status_code == 422

    # Unsafe / non-http(s) website URLs rejected
    assert (
        empty_client.post(
            "/api/organizations",
            json={"name": "XSS Co", "website": "javascript:alert(1)"},
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/organizations",
            json={"name": "Bare Host Co", "website": "example.com"},
        ).status_code
        == 422
    )

    # Duplicate names are allowed
    dup = empty_client.post("/api/organizations", json={"name": "acme robotics"})
    assert dup.status_code == 201

    # Add contact and two deals (one open, one won)
    c = empty_client.post(
        "/api/contacts",
        json={
            "name": "Alice Ward",
            "organization_id": org["id"],
            "status": "qualified",
        },
    ).json()
    empty_client.post(
        "/api/deals",
        json={
            "name": "Open Deal",
            "organization_id": org["id"],
            "contact_id": c["id"],
            "stage": "Proposal",
            "value": 30000,
        },
    )
    empty_client.post(
        "/api/deals",
        json={
            "name": "Closed Won Deal",
            "organization_id": org["id"],
            "stage": "Won",
            "value": 50000,
        },
    )

    listed = empty_client.get("/api/organizations").json()
    first = next(item for item in listed if item["id"] == org["id"])
    assert first["contact_count"] == 1
    assert first["deal_count"] == 2
    assert first["open_deal_count"] == 1
    assert first["open_deal_value"] == 30000

    # Update org
    upd = empty_client.patch(
        f"/api/organizations/{org['id']}", json={"industry": "Automation"}
    )
    assert upd.status_code == 200
    assert upd.json()["industry"] == "Automation"


def test_organization_delete_impact_and_cascade(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Cascade Corp"}).json()
    other = empty_client.post(
        "/api/organizations", json={"name": "Survivor Corp"}
    ).json()

    c = empty_client.post(
        "/api/contacts", json={"name": "Bob Lee", "organization_id": org["id"]}
    ).json()
    d = empty_client.post(
        "/api/deals",
        json={
            "name": "Big Deal",
            "organization_id": org["id"],
            "contact_id": c["id"],
            "stage": "New",
            "value": 15000,
        },
    ).json()
    survivor_deal = empty_client.post(
        "/api/deals",
        json={
            "name": "Survivor Deal",
            "organization_id": other["id"],
            "stage": "New",
            "value": 9000,
        },
    ).json()
    assert [d["position"], survivor_deal["position"]] == [0, 1]
    # 1 contact-only, 1 deal-only, 1 dual-linked -> 3 distinct activities
    empty_client.post(
        "/api/activities",
        json={"type": "note", "contact_id": c["id"], "description": "Contact note"},
    )
    empty_client.post(
        "/api/activities",
        json={"type": "call", "deal_id": d["id"], "description": "Deal call"},
    )
    empty_client.post(
        "/api/activities",
        json={
            "type": "email",
            "contact_id": c["id"],
            "deal_id": d["id"],
            "description": "Shared email",
        },
    )

    impact = empty_client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {
        "contacts_to_delete": 1,
        "deals_to_delete": 1,
        "activities_to_delete": 3,
    }

    del_res = empty_client.delete(f"/api/organizations/{org['id']}")
    assert del_res.status_code == 204
    assert empty_client.get(f"/api/organizations/{org['id']}").status_code == 404
    assert empty_client.get("/api/contacts").json() == []
    remaining_deals = empty_client.get("/api/deals").json()
    assert len(remaining_deals) == 1
    assert remaining_deals[0]["id"] == survivor_deal["id"]
    assert remaining_deals[0]["position"] == 0
    assert len(empty_client.get("/api/organizations").json()) == 1
    assert empty_client.get("/api/organizations").json()[0]["id"] == other["id"]
