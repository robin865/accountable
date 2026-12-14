from __future__ import annotations

from fastapi import APIRouter

from backend.app.deps import Conn
from backend.app.schemas import DashboardOut
from backend.app.services import dashboard as dashboard_service

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardOut)
def get_dashboard(conn: Conn) -> dict:
    return dashboard_service.get_dashboard(conn)
