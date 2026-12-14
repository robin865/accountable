from __future__ import annotations

from fastapi import APIRouter, Query, Response, status

from backend.app.deps import Conn
from backend.app.schemas import ActivityCreate, ActivityOut, ActivityUpdate
from backend.app.services import activities as activity_service

router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("", response_model=list[ActivityOut])
def list_activities(
    conn: Conn,
    type: str | None = Query(default=None),
    organization_id: int | None = Query(default=None),
    contact_id: int | None = Query(default=None),
    deal_id: int | None = Query(default=None),
    follow_up: str | None = Query(default=None),
    q: str | None = Query(default=None),
) -> list[dict]:
    return activity_service.list_activities(
        conn,
        activity_type=type,
        organization_id=organization_id,
        contact_id=contact_id,
        deal_id=deal_id,
        follow_up=follow_up,
        q=q,
    )


@router.post("", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
def create_activity(payload: ActivityCreate, conn: Conn) -> dict:
    return activity_service.create_activity(conn, payload.model_dump())


@router.patch("/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: int, payload: ActivityUpdate, conn: Conn) -> dict:
    return activity_service.update_activity(
        conn, activity_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/{activity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_activity(activity_id: int, conn: Conn) -> Response:
    activity_service.delete_activity(conn, activity_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
