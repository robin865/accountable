from __future__ import annotations

from sqlalchemy import Connection, asc, func, or_, select

from backend.app.tables import contacts, deals, organizations


def global_search(conn: Connection, query: str) -> dict:
    term = query.strip().lower()
    if not term:
        return {"organizations": [], "contacts": [], "deals": []}

    org_rows = (
        conn.execute(
            select(organizations.c.id, organizations.c.name, organizations.c.industry)
            .where(
                or_(
                    func.lower(organizations.c.name).contains(term, autoescape=True),
                    func.lower(func.coalesce(organizations.c.industry, "")).contains(
                        term, autoescape=True
                    ),
                )
            )
            .order_by(asc(func.lower(organizations.c.name)), asc(organizations.c.id))
            .limit(8)
        )
        .mappings()
        .all()
    )

    contact_rows = (
        conn.execute(
            select(
                contacts.c.id,
                contacts.c.name,
                contacts.c.email,
                contacts.c.job_title,
                contacts.c.status,
            )
            .where(
                or_(
                    func.lower(contacts.c.name).contains(term, autoescape=True),
                    func.lower(func.coalesce(contacts.c.email, "")).contains(
                        term, autoescape=True
                    ),
                    func.lower(func.coalesce(contacts.c.job_title, "")).contains(
                        term, autoescape=True
                    ),
                )
            )
            .order_by(asc(func.lower(contacts.c.name)), asc(contacts.c.id))
            .limit(8)
        )
        .mappings()
        .all()
    )

    deal_rows = (
        conn.execute(
            select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value)
            .where(func.lower(deals.c.name).contains(term, autoescape=True))
            .order_by(asc(func.lower(deals.c.name)), asc(deals.c.id))
            .limit(8)
        )
        .mappings()
        .all()
    )

    return {
        "organizations": [dict(r) for r in org_rows],
        "contacts": [dict(r) for r in contact_rows],
        "deals": [dict(r) for r in deal_rows],
    }
