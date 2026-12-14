from __future__ import annotations

from fastapi import APIRouter, Query

from backend.app.deps import Conn
from backend.app.schemas import GlobalSearchOut
from backend.app.services import search as search_service

router = APIRouter(tags=["search"])


@router.get("/search", response_model=GlobalSearchOut)
def search(
    conn: Conn,
    q: str = Query(default=""),
) -> dict:
    return search_service.global_search(conn, q)
