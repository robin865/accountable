from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import Connection

from backend.app.deps import get_conn
from backend.app.schemas import (
    ContactCreate,
    ContactDeleteImpact,
    ContactDetailOut,
    ContactOut,
    ContactUpdate,
)
from backend.app.services import contacts as contact_service

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut])
def list_contacts(
    status_filter: str | None = Query(default=None, alias="status"),
    organization_id: int | None = Query(default=None),
    conn: Connection = Depends(get_conn),
) -> list[dict]:
    return contact_service.list_contacts(
        conn, status=status_filter, organization_id=organization_id
    )


@router.post("", response_model=ContactOut, status_code=status.HTTP_201_CREATED)
def create_contact(
    payload: ContactCreate, conn: Connection = Depends(get_conn)
) -> dict:
    return contact_service.create_contact(conn, payload.model_dump())


@router.get("/{contact_id}", response_model=ContactDetailOut)
def get_contact(contact_id: int, conn: Connection = Depends(get_conn)) -> dict:
    return contact_service.get_contact(conn, contact_id)


@router.patch("/{contact_id}", response_model=ContactOut)
def update_contact(
    contact_id: int, payload: ContactUpdate, conn: Connection = Depends(get_conn)
) -> dict:
    return contact_service.update_contact(
        conn, contact_id, payload.model_dump(exclude_unset=True)
    )


@router.get("/{contact_id}/delete-impact", response_model=ContactDeleteImpact)
def get_contact_delete_impact(
    contact_id: int, conn: Connection = Depends(get_conn)
) -> dict:
    return contact_service.get_contact_delete_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contact(contact_id: int, conn: Connection = Depends(get_conn)) -> Response:
    contact_service.delete_contact(conn, contact_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
