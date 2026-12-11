from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Connection

from backend.app.deps import get_conn
from backend.app.schemas import GlobalSearchOut
from backend.app.services import search as search_service

router = APIRouter(tags=["search"])


@router.get("/search", response_model=GlobalSearchOut)
def search(
    q: str = Query(default=""),
    conn: Connection = Depends(get_conn),
) -> dict:
    return search_service.global_search(conn, q)
