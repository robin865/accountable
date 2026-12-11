from __future__ import annotations

from datetime import date

from sqlalchemy import Connection, and_, asc, desc, select

from backend.app.services.activities import enrich_activities
from backend.app.services.common import (
    calc_expected_revenue,
    is_deal_overdue,
    local_today_iso,
)
from backend.app.tables import FUNNEL_STAGES, OPEN_STAGES, activities, deals

MONTH_ABBR = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)


def _last_12_months(ref: date) -> list[tuple[str, str]]:
    months: list[tuple[str, str]] = []
    year = ref.year
    month = ref.month
    for offset in range(11, -1, -1):
        total = year * 12 + (month - 1) - offset
        y, m0 = divmod(total, 12)
        m = m0 + 1
        key = f"{y:04d}-{m:02d}"
        label = f"{MONTH_ABBR[m0]} {y}"
        months.append((key, label))
    return months


def get_dashboard(conn: Connection, today_date: date | None = None) -> dict:
    ref_date = today_date or date.today()
    today_str = ref_date.isoformat()

    all_deals = conn.execute(select(deals)).mappings().all()

    open_pipeline_value = 0
    open_expected_revenue = 0
    open_deal_count = 0
    overdue_open_deals = 0

    funnel_map: dict[str, dict] = {
        s: {"stage": s, "deal_count": 0, "total_value": 0, "expected_revenue": 0}
        for s in FUNNEL_STAGES
    }

    months = _last_12_months(ref_date)
    monthly_map: dict[str, dict] = {
        key: {"month": key, "label": label, "deals_won": 0, "revenue_won": 0}
        for key, label in months
    }

    won_revenue_12m = 0
    won_deals_12m = 0

    for d in all_deals:
        val = int(d["value"])
        prob = int(d["probability"])
        exp = calc_expected_revenue(val, prob)
        stage = d["stage"]

        if stage in OPEN_STAGES:
            open_pipeline_value += val
            open_expected_revenue += exp
            open_deal_count += 1
            if is_deal_overdue(stage, d["close_date"], today_str):
                overdue_open_deals += 1

        if stage in funnel_map:
            bucket = funnel_map[stage]
            bucket["deal_count"] += 1
            bucket["total_value"] += val
            bucket["expected_revenue"] += exp

        if stage == "Won":
            date_src = d["close_date"] or d["updated_at"]
            month_key = date_src[:7] if date_src and len(date_src) >= 7 else ""
            if month_key in monthly_map:
                monthly_map[month_key]["deals_won"] += 1
                monthly_map[month_key]["revenue_won"] += val
                won_deals_12m += 1
                won_revenue_12m += val

    recent_rows = [
        dict(r)
        for r in conn.execute(
            select(activities)
            .order_by(desc(activities.c.occurred_at), desc(activities.c.id))
            .limit(10)
        )
        .mappings()
        .all()
    ]
    recent_activities = enrich_activities(conn, recent_rows, today_str)

    followup_rows = [
        dict(r)
        for r in conn.execute(
            select(activities)
            .where(
                and_(
                    activities.c.follow_up_date.is_not(None),
                    activities.c.is_done.is_(False),
                )
            )
            .order_by(asc(activities.c.follow_up_date), asc(activities.c.id))
        )
        .mappings()
        .all()
    ]
    open_follow_ups = enrich_activities(conn, followup_rows, today_str)
    overdue_follow_ups = sum(1 for item in open_follow_ups if item["is_overdue"])
    due_today_follow_ups = sum(1 for item in open_follow_ups if item["is_due_today"])

    return {
        "kpis": {
            "open_pipeline_value": open_pipeline_value,
            "open_expected_revenue": open_expected_revenue,
            "open_deal_count": open_deal_count,
            "overdue_open_deals": overdue_open_deals,
            "won_revenue_12m": won_revenue_12m,
            "won_deals_12m": won_deals_12m,
            "open_follow_ups": len(open_follow_ups),
            "overdue_follow_ups": overdue_follow_ups,
            "due_today_follow_ups": due_today_follow_ups,
        },
        "monthly_won": [monthly_map[key] for key, _ in months],
        "sales_funnel": [funnel_map[s] for s in FUNNEL_STAGES],
        "recent_activities": recent_activities,
        "open_follow_ups": open_follow_ups,
    }
