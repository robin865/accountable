from __future__ import annotations

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import Connection

from backend.app.deps import get_conn
from backend.app.schemas import (
    OrganizationCreate,
    OrganizationDeleteImpact,
    OrganizationDetailOut,
    OrganizationOut,
    OrganizationUpdate,
)
from backend.app.services import organizations as org_service

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("", response_model=list[OrganizationOut])
def list_organizations(conn: Connection = Depends(get_conn)) -> list[dict]:
    return org_service.list_organizations(conn)


@router.post("", response_model=OrganizationOut, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate, conn: Connection = Depends(get_conn)
) -> dict:
    return org_service.create_organization(conn, payload.model_dump())


@router.get("/{org_id}", response_model=OrganizationDetailOut)
def get_organization(org_id: int, conn: Connection = Depends(get_conn)) -> dict:
    return org_service.get_organization(conn, org_id)


@router.patch("/{org_id}", response_model=OrganizationOut)
def update_organization(
    org_id: int, payload: OrganizationUpdate, conn: Connection = Depends(get_conn)
) -> dict:
    return org_service.update_organization(
        conn, org_id, payload.model_dump(exclude_unset=True)
    )


@router.get("/{org_id}/delete-impact", response_model=OrganizationDeleteImpact)
def get_organization_delete_impact(
    org_id: int, conn: Connection = Depends(get_conn)
) -> dict:
    return org_service.get_organization_delete_impact(conn, org_id)


@router.delete("/{org_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_organization(org_id: int, conn: Connection = Depends(get_conn)) -> Response:
    org_service.delete_organization(conn, org_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
