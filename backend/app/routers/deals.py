from __future__ import annotations

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import Connection

from backend.app.deps import get_conn
from backend.app.schemas import (
    DealCreate,
    DealDeleteImpact,
    DealDetailOut,
    DealMoveRequest,
    DealMoveResponse,
    DealOut,
    DealUpdate,
)
from backend.app.services import deals as deal_service

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=list[DealOut])
def list_deals(conn: Connection = Depends(get_conn)) -> list[dict]:
    return deal_service.list_deals(conn)


@router.post("", response_model=DealOut, status_code=status.HTTP_201_CREATED)
def create_deal(payload: DealCreate, conn: Connection = Depends(get_conn)) -> dict:
    return deal_service.create_deal(conn, payload.model_dump())


@router.get("/{deal_id}", response_model=DealDetailOut)
def get_deal(deal_id: int, conn: Connection = Depends(get_conn)) -> dict:
    return deal_service.get_deal(conn, deal_id)


@router.patch("/{deal_id}", response_model=DealOut)
def update_deal(
    deal_id: int, payload: DealUpdate, conn: Connection = Depends(get_conn)
) -> dict:
    return deal_service.update_deal(
        conn, deal_id, payload.model_dump(exclude_unset=True)
    )


@router.post("/{deal_id}/move", response_model=DealMoveResponse)
def move_deal(
    deal_id: int, payload: DealMoveRequest, conn: Connection = Depends(get_conn)
) -> dict:
    return deal_service.move_deal(conn, deal_id, payload.stage, payload.position)


@router.get("/{deal_id}/delete-impact", response_model=DealDeleteImpact)
def get_deal_delete_impact(deal_id: int, conn: Connection = Depends(get_conn)) -> dict:
    return deal_service.get_deal_delete_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deal(deal_id: int, conn: Connection = Depends(get_conn)) -> Response:
    deal_service.delete_deal(conn, deal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
