from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from app.core.rbac import get_current_principal, is_support_admin
from app.database import get_db
from app.models import SupportTicket


router = APIRouter(prefix="/api/support", tags=["Help & Support"])

TicketCategory = Literal[
    "Bug/Lacking",
    "New Tool Request",
    "Access Issue",
    "Feature Suggestion",
]
TicketPriority = Literal["Low", "Medium", "High"]
TicketStatus = Literal["Open", "In Progress", "Resolved"]


class TicketCreate(BaseModel):
    category: TicketCategory
    priority: TicketPriority
    description: str = Field(min_length=1, max_length=5000)

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Describe the issue or request.")
        return normalized


class TicketUpdate(BaseModel):
    status: TicketStatus | None = None
    resolution_notes: str | None = Field(default=None, max_length=4000)

    @field_validator("resolution_notes")
    @classmethod
    def normalize_resolution_notes(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @model_validator(mode="after")
    def require_update(self):
        if "status" in self.model_fields_set and self.status is None:
            raise ValueError("Status cannot be null.")
        if self.status is None and self.resolution_notes is None:
            raise ValueError("Provide a status or resolution note to update.")
        return self


def _ticket_data(ticket: SupportTicket) -> dict:
    return {
        "id": ticket.id,
        "ticket_code": ticket.ticket_code,
        "user_name": ticket.user_name,
        "designation": ticket.designation,
        "category": ticket.category,
        "priority": ticket.priority,
        "description": ticket.description,
        "status": ticket.status,
        "resolution_notes": ticket.resolution_notes,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
    }


@router.post("/tickets", status_code=status.HTTP_201_CREATED)
def create_ticket(
    payload: TicketCreate,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    ticket = SupportTicket(
        requester_user_id=principal["user_id"],
        user_name=principal["display_name"],
        designation=principal["role"],
        category=payload.category,
        priority=payload.priority,
        description=payload.description,
        status="Open",
        resolution_notes="",
    )
    db.add(ticket)
    db.flush()
    ticket.ticket_code = f"TP-{100 + ticket.id}"
    db.commit()
    db.refresh(ticket)
    return _ticket_data(ticket)


@router.get("/tickets")
def list_tickets(
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    query = db.query(SupportTicket)
    if not is_support_admin(principal):
        query = query.filter(SupportTicket.requester_user_id == principal["user_id"])
    tickets = query.order_by(SupportTicket.created_at.desc(), SupportTicket.id.desc()).all()
    return [_ticket_data(ticket) for ticket in tickets]


@router.patch("/tickets/{ticket_id}")
def update_ticket(
    ticket_id: int,
    payload: TicketUpdate,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    if not is_support_admin(principal):
        raise HTTPException(
            status_code=403,
            detail="Only Top Leadership or Support Admins can update support tickets.",
        )
    ticket = db.get(SupportTicket, ticket_id)
    if ticket is None:
        raise HTTPException(status_code=404, detail="Support ticket not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "status" in updates:
        ticket.status = updates["status"]
        ticket.resolved_by_user_id = (
            principal["user_id"] if ticket.status == "Resolved" else None
        )
    if "resolution_notes" in updates:
        ticket.resolution_notes = updates["resolution_notes"] or ""
        if ticket.status == "Resolved":
            ticket.resolved_by_user_id = principal["user_id"]
    db.commit()
    db.refresh(ticket)
    return _ticket_data(ticket)
