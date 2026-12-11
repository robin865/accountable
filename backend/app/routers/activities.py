from __future__ import annotations

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import Connection

from backend.app.deps import get_conn
from backend.app.schemas import ActivityCreate, ActivityOut, ActivityUpdate
from backend.app.services import activities as activity_service

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
def create_activity(
    payload: ActivityCreate, conn: Connection = Depends(get_conn)
) -> dict:
    return activity_service.create_activity(conn, payload.model_dump())


@router.patch("/{activity_id}", response_model=ActivityOut)
def update_activity(
    activity_id: int, payload: ActivityUpdate, conn: Connection = Depends(get_conn)
) -> dict:
    return activity_service.update_activity(
        conn, activity_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/{activity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_activity(
    activity_id: int, conn: Connection = Depends(get_conn)
) -> Response:
    activity_service.delete_activity(conn, activity_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
