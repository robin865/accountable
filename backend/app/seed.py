from __future__ import annotations

import argparse
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import Connection, Engine, delete, func, insert, select

from backend.app.db import get_engine, init_db
from backend.app.services.common import inserted_id
from backend.app.tables import activities, contacts, deals, organizations


def _date_offset(ref: date, days: int) -> str:
    return (ref + timedelta(days=days)).isoformat()


def _month_date(ref: date, months_ago: int, day: int = 15) -> str:
    total = ref.year * 12 + (ref.month - 1) - months_ago
    y, m0 = divmod(total, 12)
    m = m0 + 1
    clamped_day = min(day, 28)
    candidate = min(date(y, m, clamped_day), ref)
    return candidate.isoformat()


def _ts_offset(ref_now: datetime, hours_ago: int) -> str:
    return (ref_now - timedelta(hours=hours_ago)).strftime("%Y-%m-%dT%H:%M:%SZ")


def _insert_sample_data(conn: Connection) -> dict[str, int]:
    today = date.today()
    now_dt = datetime.now(UTC)
    now_iso = now_dt.strftime("%Y-%m-%dT%H:%M:%SZ")

    org_specs = [
        (
            "Northstar Logistics",
            "https://northstarlogistics.example",
            "Logistics",
            "Regional cold-chain and freight network across 12 hubs.",
        ),
        (
            "Harborview Health",
            "https://harborviewhealth.example",
            "Healthcare",
            "Multi-clinic outpatient provider modernizing intake and billing.",
        ),
        (
            "Bramble Manufacturing",
            "https://bramblemfg.example",
            "Manufacturing",
            "Precision industrial parts supplier with three Midwest plants.",
        ),
        (
            "Clearwater Energy",
            "https://clearwaterenergy.example",
            "Energy",
            "Grid telemetry and renewable asset operator.",
        ),
        (
            "Meridian Retail",
            "https://meridianretail.example",
            "Retail",
            "Specialty home-goods chain expanding to 20 locations.",
        ),
        (
            "Alder Software",
            "https://aldersoftware.example",
            "Software",
            "B2B workflow platform evaluating multi-site ERP connectors.",
        ),
        (
            "Keystone Financial",
            "https://keystonefin.example",
            "Financial Services",
            "Mid-market commercial advisory and treasury firm.",
        ),
        (
            "Crestline Education",
            "https://crestlineedu.example",
            "Education",
            "Private college network standardizing campus scheduling.",
        ),
    ]
    org_ids: dict[str, int] = {}
    for name, website, industry, notes in org_specs:
        res = conn.execute(
            insert(organizations).values(
                name=name,
                website=website,
                industry=industry,
                notes=notes,
                created_at=now_iso,
                updated_at=now_iso,
            )
        )
        org_ids[name] = inserted_id(res)

    contact_specs = [
        (
            "Elena Vasquez",
            "elena.vasquez@northstarlogistics.example",
            "555-0101",
            "VP Operations",
            "Northstar Logistics",
            "customer",
        ),
        (
            "Tariq Mansour",
            "tariq.mansour@northstarlogistics.example",
            "555-0102",
            "Warehouse Systems Lead",
            "Northstar Logistics",
            "qualified",
        ),
        (
            "Dr. Hannah Brooks",
            "hannah.brooks@harborviewhealth.example",
            "555-0103",
            "Chief Operating Officer",
            "Harborview Health",
            "customer",
        ),
        (
            "Samir Patel",
            "samir.patel@harborviewhealth.example",
            "555-0104",
            "Revenue Cycle Manager",
            "Harborview Health",
            "qualified",
        ),
        (
            "Priya Nair",
            "priya.nair@bramblemfg.example",
            "555-0105",
            "Plant Director",
            "Bramble Manufacturing",
            "customer",
        ),
        (
            "Owen Kowalski",
            "owen.kowalski@bramblemfg.example",
            "555-0106",
            "Quality Systems Engineer",
            "Bramble Manufacturing",
            "lead",
        ),
        (
            "David Okafor",
            "david.okafor@clearwaterenergy.example",
            "555-0107",
            "Head of Grid Engineering",
            "Clearwater Energy",
            "customer",
        ),
        (
            "Claire Lindholm",
            "claire.lindholm@clearwaterenergy.example",
            "555-0108",
            "Fleet Program Manager",
            "Clearwater Energy",
            "lead",
        ),
        (
            "Rachel Kim",
            "rachel.kim@meridianretail.example",
            "555-0109",
            "VP Store Operations",
            "Meridian Retail",
            "qualified",
        ),
        (
            "Benito Morales",
            "benito.morales@meridianretail.example",
            "555-0110",
            "POS Systems Analyst",
            "Meridian Retail",
            "lead",
        ),
        (
            "Nora Gallagher",
            "nora.gallagher@aldersoftware.example",
            "555-0111",
            "VP Engineering",
            "Alder Software",
            "qualified",
        ),
        (
            "Lucas Meyer",
            "lucas.meyer@aldersoftware.example",
            "555-0112",
            "Solutions Architect",
            "Alder Software",
            "lead",
        ),
        (
            "Marcus Chen",
            "marcus.chen@keystonefin.example",
            "555-0113",
            "Managing Director",
            "Keystone Financial",
            "customer",
        ),
        (
            "Grace Alcott",
            "grace.alcott@keystonefin.example",
            "555-0114",
            "Compliance Officer",
            "Keystone Financial",
            "qualified",
        ),
        (
            "Daniel Foster",
            "daniel.foster@crestlineedu.example",
            "555-0115",
            "IT Director",
            "Crestline Education",
            "qualified",
        ),
        (
            "Amina Hassan",
            "amina.hassan@crestlineedu.example",
            "555-0116",
            "Registrar Operations",
            "Crestline Education",
            "lead",
        ),
        # Two standalone contacts with no organization (optional relationship)
        (
            "Jordan Ellis",
            "jordan.ellis@independent-advisors.example",
            "555-0117",
            "Independent Supply Consultant",
            None,
            "lead",
        ),
        (
            "Tessa Moreau",
            "tessa.moreau@moreau-consulting.example",
            "555-0118",
            "Fractional CFO",
            None,
            "qualified",
        ),
    ]
    contact_ids: dict[str, int] = {}
    for name, email, phone, title, org_name, status in contact_specs:
        res = conn.execute(
            insert(contacts).values(
                name=name,
                email=email,
                phone=phone,
                job_title=title,
                organization_id=org_ids[org_name] if org_name else None,
                status=status,
                created_at=now_iso,
                updated_at=now_iso,
            )
        )
        contact_ids[name] = inserted_id(res)

    # 24 deals: 4 New, 3 Qualified, 3 Proposal, 3 Negotiation, 8 Won, 3 Lost
    deal_specs = [
        # New (4)
        (
            "Warehouse Telemetry Rollout",
            "Northstar Logistics",
            "Tariq Mansour",
            "New",
            24000,
            10,
            _date_offset(today, 38),
            0,
        ),
        (
            "Clinic Intake Portal",
            "Harborview Health",
            "Dr. Hannah Brooks",
            "New",
            18000,
            10,
            _date_offset(today, 55),
            1,
        ),
        (
            "Regional POS Expansion",
            "Meridian Retail",
            "Benito Morales",
            "New",
            14000,
            10,
            None,
            2,
        ),
        (
            "Fleet Route Pilot",
            "Clearwater Energy",
            None,
            "New",
            10000,
            10,
            _date_offset(today, 49),
            3,
        ),
        # Qualified (3) — includes 1 overdue
        (
            "Plant Floor Analytics",
            "Bramble Manufacturing",
            "Priya Nair",
            "Qualified",
            32000,
            25,
            _date_offset(today, 32),
            0,
        ),
        (
            "Compliance Audit Suite",
            "Keystone Financial",
            "Marcus Chen",
            "Qualified",
            28000,
            25,
            _date_offset(today, -8),
            1,
        ),
        (
            "Campus Scheduling License",
            "Crestline Education",
            "Daniel Foster",
            "Qualified",
            16000,
            25,
            _date_offset(today, 45),
            2,
        ),
        # Proposal (3) — includes 1 overdue + 1 custom probability (60%)
        (
            "Multi-Site ERP Connector",
            "Alder Software",
            "Nora Gallagher",
            "Proposal",
            26000,
            50,
            _date_offset(today, 11),
            0,
        ),
        (
            "Cold Chain Sensors",
            "Northstar Logistics",
            "Elena Vasquez",
            "Proposal",
            18000,
            50,
            _date_offset(today, -13),
            1,
        ),
        (
            "Patient Billing Sync",
            "Harborview Health",
            "Samir Patel",
            "Proposal",
            14000,
            60,
            _date_offset(today, 28),
            2,
        ),
        # Negotiation (3) — includes 1 overdue + 1 no main contact
        (
            "Annual Grid Platform",
            "Clearwater Energy",
            "David Okafor",
            "Negotiation",
            24000,
            75,
            _date_offset(today, 8),
            0,
        ),
        (
            "Treasury Reporting Renewal",
            "Keystone Financial",
            "Grace Alcott",
            "Negotiation",
            16000,
            75,
            _date_offset(today, -5),
            1,
        ),
        (
            "Store Inventory Upgrade",
            "Meridian Retail",
            None,
            "Negotiation",
            12000,
            75,
            _date_offset(today, 17),
            2,
        ),
        # Won (8) — distributed across the past 11 months
        (
            "Regional Cold Storage",
            "Northstar Logistics",
            "Elena Vasquez",
            "Won",
            29000,
            100,
            _month_date(today, 0, 6),
            0,
        ),
        (
            "Core Metering Suite",
            "Clearwater Energy",
            "David Okafor",
            "Won",
            34000,
            100,
            _month_date(today, 1, 20),
            1,
        ),
        (
            "Quality Control Hub",
            "Bramble Manufacturing",
            "Priya Nair",
            "Won",
            24000,
            100,
            _month_date(today, 1, 7),
            2,
        ),
        (
            "Outpatient Claims Bridge",
            "Harborview Health",
            "Dr. Hannah Brooks",
            "Won",
            25000,
            100,
            _month_date(today, 2, 16),
            3,
        ),
        (
            "Advisory Data Warehouse",
            "Keystone Financial",
            "Marcus Chen",
            "Won",
            52000,
            100,
            _month_date(today, 3, 18),
            4,
        ),
        (
            "Storefront Sync Rollout",
            "Meridian Retail",
            "Rachel Kim",
            "Won",
            34000,
            100,
            _month_date(today, 4, 12),
            5,
        ),
        (
            "Enterprise API Add-on",
            "Alder Software",
            "Nora Gallagher",
            "Won",
            48000,
            100,
            _month_date(today, 6, 14),
            6,
        ),
        (
            "Campus Portal Upgrade",
            "Crestline Education",
            "Daniel Foster",
            "Won",
            31000,
            100,
            _month_date(today, 9, 19),
            7,
        ),
        # Lost (3)
        (
            "Legacy Freight Bridge",
            "Northstar Logistics",
            "Tariq Mansour",
            "Lost",
            21000,
            0,
            _month_date(today, 2, 14),
            0,
        ),
        (
            "Branch Portal Redesign",
            "Keystone Financial",
            "Grace Alcott",
            "Lost",
            18000,
            0,
            _month_date(today, 1, 5),
            1,
        ),
        (
            "Clinic Kiosk Trial",
            "Harborview Health",
            "Samir Patel",
            "Lost",
            12000,
            0,
            _month_date(today, 3, 22),
            2,
        ),
    ]
    deal_ids: dict[str, int] = {}
    for name, org_name, contact_name, stage, value, prob, close_date, pos in deal_specs:
        res = conn.execute(
            insert(deals).values(
                name=name,
                organization_id=org_ids[org_name],
                contact_id=contact_ids[contact_name] if contact_name else None,
                stage=stage,
                value=value,
                probability=prob,
                close_date=close_date,
                position=pos,
                created_at=now_iso,
                updated_at=now_iso,
            )
        )
        deal_ids[name] = inserted_id(res)

    # 30 Activities: user notes/calls/emails + read-only stage changes,
    # 3 overdue follow-ups, 2 due today, 4 upcoming, 4 completed, 4 dual-linked
    activity_specs = [
        # (type, is_system, contact_name, deal_name, description, hours_ago, follow_up_offset, is_done)
        (
            "stage_change",
            True,
            None,
            "Annual Grid Platform",
            "Moved from Proposal to Negotiation",
            2,
            None,
            False,
        ),
        (
            "call",
            False,
            "Samir Patel",
            "Patient Billing Sync",
            "Reviewed billing export fields with clinic operations team",
            4,
            None,
            False,
        ),
        (
            "email",
            False,
            "Nora Gallagher",
            "Multi-Site ERP Connector",
            "Sent updated two-year license quote ($26,000)",
            18,
            3,
            False,
        ),
        (
            "stage_change",
            True,
            None,
            "Regional Cold Storage",
            "Moved from Negotiation to Won",
            30,
            None,
            False,
        ),
        (
            "note",
            False,
            "Elena Vasquez",
            None,
            "Procurement prefers annual billing starting January",
            34,
            None,
            False,
        ),
        (
            "call",
            False,
            "Rachel Kim",
            "Store Inventory Upgrade",
            "Discovery call on 14-store inventory rollout",
            52,
            None,
            False,
        ),
        (
            "stage_change",
            True,
            None,
            "Multi-Site ERP Connector",
            "Moved from Qualified to Proposal",
            74,
            None,
            False,
        ),
        (
            "email",
            False,
            "David Okafor",
            "Annual Grid Platform",
            "Walk through final pricing sheet before signature",
            80,
            0,
            False,
        ),
        (
            "note",
            False,
            None,
            "Patient Billing Sync",
            "Requested custom 60% probability until IT sign-off",
            96,
            None,
            False,
        ),
        (
            "call",
            False,
            "Daniel Foster",
            "Campus Scheduling License",
            "Introductory call with IT director on campus scheduling",
            112,
            10,
            False,
        ),
        # Overdue open follow-ups (3)
        (
            "email",
            False,
            "Grace Alcott",
            "Treasury Reporting Renewal",
            "Send revised redlines to legal counsel",
            130,
            -7,
            False,
        ),
        (
            "call",
            False,
            None,
            "Cold Chain Sensors",
            "Confirm sensor mounting specs with warehouse lead",
            150,
            -4,
            False,
        ),
        (
            "email",
            False,
            "Marcus Chen",
            "Compliance Audit Suite",
            "Share SOC 2 summary with Marcus Chen",
            168,
            -2,
            False,
        ),
        # Second due-today follow-up
        (
            "call",
            False,
            "Tariq Mansour",
            "Warehouse Telemetry Rollout",
            "Confirm pilot warehouse list for Q1 kickoff",
            190,
            0,
            False,
        ),
        # Additional upcoming open follow-ups (2 more -> total 4 upcoming)
        (
            "note",
            False,
            "Priya Nair",
            None,
            "Follow up on Q1 budget approval timeline",
            210,
            6,
            False,
        ),
        (
            "email",
            False,
            "Jordan Ellis",
            None,
            "Send referral partner overview deck",
            230,
            14,
            False,
        ),
        # Completed follow-ups (4)
        (
            "call",
            False,
            "Elena Vasquez",
            "Regional Cold Storage",
            "Finalized signed MSA and kickoff dates",
            260,
            -10,
            True,
        ),
        (
            "email",
            False,
            "Dr. Hannah Brooks",
            "Clinic Intake Portal",
            "Delivered security architecture summary",
            280,
            -12,
            True,
        ),
        (
            "call",
            False,
            "Priya Nair",
            "Plant Floor Analytics",
            "Completed live shop-floor analytics walkthrough",
            310,
            -15,
            True,
        ),
        (
            "email",
            False,
            "Tessa Moreau",
            None,
            "Shared introductory pricing guide for client referrals",
            340,
            -18,
            True,
        ),
        # Stage changes & historical notes/calls/emails
        (
            "stage_change",
            True,
            None,
            "Core Metering Suite",
            "Moved from Negotiation to Won",
            400,
            None,
            False,
        ),
        (
            "stage_change",
            True,
            None,
            "Legacy Freight Bridge",
            "Moved from Proposal to Lost",
            460,
            None,
            False,
        ),
        (
            "note",
            False,
            "Lucas Meyer",
            "Multi-Site ERP Connector",
            "Engineering confirmed REST webhook compatibility",
            490,
            None,
            False,
        ),
        (
            "call",
            False,
            "Owen Kowalski",
            None,
            "Discussed sensor calibration requirements for Plant 2",
            520,
            None,
            False,
        ),
        (
            "email",
            False,
            "Claire Lindholm",
            "Fleet Route Pilot",
            "Sent sandbox credentials for two-week route pilot",
            550,
            None,
            False,
        ),
        (
            "note",
            False,
            "Benito Morales",
            "Regional POS Expansion",
            "Waiting on store rollout calendar before setting close date",
            590,
            None,
            False,
        ),
        (
            "call",
            False,
            "Amina Hassan",
            None,
            "Reviewed registrar semester scheduling workflow",
            630,
            None,
            False,
        ),
        (
            "email",
            False,
            "Rachel Kim",
            "Storefront Sync Rollout",
            "Post-go-live check-in confirmed smooth store sync",
            680,
            None,
            False,
        ),
        (
            "note",
            False,
            "Marcus Chen",
            "Advisory Data Warehouse",
            "Quarterly business review scheduled for next quarter",
            720,
            None,
            False,
        ),
        (
            "call",
            False,
            "Dr. Hannah Brooks",
            "Outpatient Claims Bridge",
            "Confirmed zero billing reconciliation issues after launch",
            760,
            None,
            False,
        ),
    ]
    for (
        act_type,
        is_system,
        contact_name,
        deal_name,
        desc_text,
        hours_ago,
        fu_offset,
        is_done,
    ) in activity_specs:
        ts = _ts_offset(now_dt, hours_ago)
        conn.execute(
            insert(activities).values(
                type=act_type,
                is_system=is_system,
                contact_id=contact_ids[contact_name] if contact_name else None,
                deal_id=deal_ids[deal_name] if deal_name else None,
                description=desc_text,
                occurred_at=ts,
                follow_up_date=_date_offset(today, fu_offset)
                if fu_offset is not None
                else None,
                is_done=is_done,
                created_at=ts,
                updated_at=ts,
            )
        )

    return {
        "organizations": len(org_specs),
        "contacts": len(contact_specs),
        "deals": len(deal_specs),
        "activities": len(activity_specs),
    }


def seed_if_empty(engine: Engine | None = None) -> bool:
    target = engine or get_engine()
    init_db(target)
    with target.begin() as conn:
        counts = [
            int(conn.execute(select(func.count(tbl.c.id))).scalar_one())
            for tbl in (organizations, contacts, deals, activities)
        ]
        if sum(counts) > 0:
            return False
        _insert_sample_data(conn)
        return True


def reset_and_seed(engine: Engine | None = None) -> dict[str, int]:
    target = engine or get_engine()
    init_db(target)
    with target.begin() as conn:
        conn.execute(delete(activities))
        conn.execute(delete(deals))
        conn.execute(delete(contacts))
        conn.execute(delete(organizations))
        return _insert_sample_data(conn)


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed Accountable SQLite database.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Clear existing records and re-seed sample data.",
    )
    args = parser.parse_args()
    engine = get_engine()
    if args.reset:
        counts = reset_and_seed(engine)
        print(
            f"Reset and seeded database: {counts['organizations']} organizations, "
            f"{counts['contacts']} contacts, {counts['deals']} deals, "
            f"{counts['activities']} activities."
        )
    else:
        seeded = seed_if_empty(engine)
        print(
            "Seeded empty database."
            if seeded
            else "Database already populated; skipped."
        )


if __name__ == "__main__":
    main()
