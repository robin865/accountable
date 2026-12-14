from __future__ import annotations

import re
from datetime import UTC, date, datetime
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ContactStatus = Literal["lead", "qualified", "customer"]
DealStage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
UserActivityType = Literal["note", "call", "email"]
AllActivityType = Literal["note", "call", "email", "stage_change"]

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _validate_non_empty(value: str, field_label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_label} is required")
    return cleaned


def _validate_optional_date(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not DATE_RE.match(cleaned):
        raise ValueError("Date must be in YYYY-MM-DD format")
    try:
        date.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValueError(
            "Date must be a valid calendar date in YYYY-MM-DD format"
        ) from exc
    return cleaned


def _validate_optional_timestamp(value: str | None, *, allow_blank: bool) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        if allow_blank:
            return None
        raise ValueError("Occurred at must be a valid ISO-8601 timestamp")
    if "T" not in cleaned and "t" not in cleaned and " " not in cleaned:
        raise ValueError("Occurred at must be a valid ISO-8601 timestamp")
    try:
        parsed = datetime.fromisoformat(
            cleaned.replace("Z", "+00:00").replace("z", "+00:00")
        )
    except ValueError as exc:
        raise ValueError("Occurred at must be a valid ISO-8601 timestamp") from exc
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _validate_optional_website(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError("Website must be a valid http:// or https:// URL")
    return cleaned


# --- Organizations ---


class OrganizationCreate(BaseModel):
    name: str = Field(..., max_length=200)
    website: str | None = Field(default=None, max_length=500)
    industry: str | None = Field(default=None, max_length=120)
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return _validate_non_empty(v, "Name")

    @field_validator("website")
    @classmethod
    def check_website(cls, v: str | None) -> str | None:
        return _validate_optional_website(v)


class OrganizationUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=200)
    website: str | None = Field(default=None, max_length=500)
    industry: str | None = Field(default=None, max_length=120)
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_non_empty(v, "Name")

    @field_validator("website")
    @classmethod
    def check_website(cls, v: str | None) -> str | None:
        return _validate_optional_website(v)


class OrganizationSummary(BaseModel):
    id: int
    name: str
    industry: str | None = None


class OrganizationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None
    created_at: str
    updated_at: str
    contact_count: int = 0
    deal_count: int = 0
    open_deal_count: int = 0
    open_deal_value: int = 0


class OrganizationDeleteImpact(BaseModel):
    contacts_to_delete: int
    deals_to_delete: int
    activities_to_delete: int


# --- Contacts ---


class ContactCreate(BaseModel):
    name: str = Field(..., max_length=200)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=60)
    job_title: str | None = Field(default=None, max_length=150)
    organization_id: int | None = None
    status: ContactStatus = "lead"

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return _validate_non_empty(v, "Name")


class ContactUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=200)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=60)
    job_title: str | None = Field(default=None, max_length=150)
    organization_id: int | None = None
    status: ContactStatus | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_non_empty(v, "Name")


class ContactSummary(BaseModel):
    id: int
    name: str
    email: str | None = None
    job_title: str | None = None
    status: ContactStatus


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    organization_name: str | None = None
    status: ContactStatus
    deal_count: int = 0
    created_at: str
    updated_at: str


class ContactDeleteImpact(BaseModel):
    deals_to_unlink: int
    activities_to_delete: int
    activities_to_unlink: int


# --- Deals ---


class DealCreate(BaseModel):
    name: str = Field(..., max_length=200)
    organization_id: int
    contact_id: int | None = None
    stage: DealStage = "New"
    value: int = Field(..., ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: str | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return _validate_non_empty(v, "Name")

    @field_validator("close_date")
    @classmethod
    def check_close_date(cls, v: str | None) -> str | None:
        return _validate_optional_date(v)


class DealUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=200)
    organization_id: int | None = None
    contact_id: int | None = None
    stage: DealStage | None = None
    value: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: str | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_non_empty(v, "Name")

    @field_validator("close_date")
    @classmethod
    def check_close_date(cls, v: str | None) -> str | None:
        return _validate_optional_date(v)


class DealMoveRequest(BaseModel):
    stage: DealStage
    position: int = Field(..., ge=0)


class DealOut(BaseModel):
    id: int
    name: str
    organization_id: int
    organization_name: str
    contact_id: int | None = None
    contact_name: str | None = None
    stage: DealStage
    value: int
    probability: int
    expected_revenue: int
    close_date: str | None = None
    position: int
    is_overdue: bool
    created_at: str
    updated_at: str


class BoardColumnSummary(BaseModel):
    stage: DealStage
    deal_count: int
    total_value: int
    expected_revenue: int


class BoardSummary(BaseModel):
    open_pipeline_value: int
    open_expected_revenue: int
    open_deal_count: int
    columns: list[BoardColumnSummary]


class DealMoveResponse(BaseModel):
    deal: DealOut
    board_summary: BoardSummary


class DealDeleteImpact(BaseModel):
    activities_to_delete: int
    activities_to_unlink: int


# --- Activities ---


class ActivityCreate(BaseModel):
    type: UserActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: str
    occurred_at: str | None = None
    follow_up_date: str | None = None
    is_done: bool = False

    @field_validator("description")
    @classmethod
    def check_description(cls, v: str) -> str:
        return _validate_non_empty(v, "Description")

    @field_validator("occurred_at")
    @classmethod
    def check_occurred_at(cls, v: str | None) -> str | None:
        return _validate_optional_timestamp(v, allow_blank=True)

    @field_validator("follow_up_date")
    @classmethod
    def check_follow_up(cls, v: str | None) -> str | None:
        return _validate_optional_date(v)

    @model_validator(mode="after")
    def check_has_link(self) -> ActivityCreate:
        if self.contact_id is None and self.deal_id is None:
            raise ValueError("An activity must link to a contact, a deal, or both")
        return self


class ActivityUpdate(BaseModel):
    type: UserActivityType | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    description: str | None = None
    occurred_at: str | None = None
    follow_up_date: str | None = None
    is_done: bool | None = None

    @field_validator("description")
    @classmethod
    def check_description(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_non_empty(v, "Description")

    @field_validator("occurred_at")
    @classmethod
    def check_occurred_at(cls, v: str | None) -> str | None:
        return _validate_optional_timestamp(v, allow_blank=False)

    @field_validator("follow_up_date")
    @classmethod
    def check_follow_up(cls, v: str | None) -> str | None:
        return _validate_optional_date(v)


class ActivityOut(BaseModel):
    id: int
    type: AllActivityType
    is_system: bool
    contact_id: int | None = None
    contact_name: str | None = None
    deal_id: int | None = None
    deal_name: str | None = None
    organization_id: int | None = None
    organization_name: str | None = None
    description: str
    occurred_at: str
    follow_up_date: str | None = None
    is_done: bool
    is_overdue: bool
    is_due_today: bool
    created_at: str
    updated_at: str


# --- Detail Responses ---


class OrganizationDetailOut(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]
    timeline: list[ActivityOut]


class ContactDetailOut(ContactOut):
    organization: OrganizationSummary | None = None
    deals: list[DealOut]
    timeline: list[ActivityOut]


class DealDetailOut(DealOut):
    organization: OrganizationSummary
    contact: ContactSummary | None = None
    timeline: list[ActivityOut]


# --- Dashboard & Search ---


class DashboardKpis(BaseModel):
    open_pipeline_value: int
    open_expected_revenue: int
    open_deal_count: int
    overdue_open_deals: int
    won_revenue_12m: int
    won_deals_12m: int
    open_follow_ups: int
    overdue_follow_ups: int
    due_today_follow_ups: int


class MonthlyWonPoint(BaseModel):
    month: str
    label: str
    deals_won: int
    revenue_won: int


class FunnelStagePoint(BaseModel):
    stage: DealStage
    deal_count: int
    total_value: int
    expected_revenue: int


class DashboardOut(BaseModel):
    kpis: DashboardKpis
    monthly_won: list[MonthlyWonPoint]
    sales_funnel: list[FunnelStagePoint]
    recent_activities: list[ActivityOut]
    open_follow_ups: list[ActivityOut]


class SearchOrganizationHit(BaseModel):
    id: int
    name: str
    industry: str | None = None


class SearchContactHit(BaseModel):
    id: int
    name: str
    email: str | None = None
    job_title: str | None = None
    status: ContactStatus


class SearchDealHit(BaseModel):
    id: int
    name: str
    stage: DealStage
    value: int


class GlobalSearchOut(BaseModel):
    organizations: list[SearchOrganizationHit]
    contacts: list[SearchContactHit]
    deals: list[SearchDealHit]
