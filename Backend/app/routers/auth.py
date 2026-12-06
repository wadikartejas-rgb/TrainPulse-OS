import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Body, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.rbac import (
    DEPARTMENTS,
    DEMO_ROLES,
    get_current_principal,
    principal_for_user,
    role_catalog,
)
from app.core.security import hash_password, issue_access_token, verify_password
from app.database import get_db
from app.models import ActivityLog, Trainer, User


router = APIRouter(prefix="/api/auth", tags=["Authentication"])
_DUMMY_PASSWORD_HASH = hash_password(secrets.token_urlsafe(24))


class DemoLoginRequest(BaseModel):
    role: str


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=180)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class SignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=180, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=10, max_length=128)
    designation: str = Field(min_length=1, max_length=60)
    department: str = Field(min_length=1, max_length=100)

    @field_validator("full_name", "email", "designation", "department")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()


class AccessDecision(BaseModel):
    trainer_id: int | None = Field(default=None, gt=0)


def _session_response(user: User, demo: bool = False) -> dict:
    return {
        "access_token": issue_access_token(
            user.id, user.email, user.designation, user.full_name
        ),
        "token_type": "bearer",
        "expires_in": 8 * 60 * 60,
        "principal": principal_for_user(user),
        "demo_only": demo,
    }


def _require_access_approver(principal: dict) -> None:
    if principal["role"] not in {"CEO", "VP"} or "access_approvals" not in principal["modules"]:
        raise HTTPException(status_code=403, detail="Only Top Leadership (CEO or VP) can approve account access.")


def _demo_user(role: str, db: Session) -> User:
    config = DEMO_ROLES.get(role)
    if config is None:
        raise HTTPException(status_code=400, detail="Choose a role from the demo role list.")
    user = db.query(User).filter(User.email == config["email"], User.is_demo.is_(True)).first()
    if user is None or user.status != "active":
        raise HTTPException(status_code=503, detail="Demo accounts are not initialized.")
    return user


@router.get("/roles")
def list_roles():
    return {
        "demo_only": True,
        "tiers": [
            "Top Leadership (C-Suite)",
            "Department Heads",
            "Management",
            "Training Faculty (Delivery)",
        ],
        "roles": role_catalog(),
        "departments": DEPARTMENTS,
    }


@router.post("/signup", status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    if len(payload.full_name) < 2:
        raise HTTPException(status_code=422, detail="Enter your full name.")
    if payload.designation not in DEMO_ROLES:
        raise HTTPException(status_code=422, detail="Select a designation from the corporate hierarchy.")
    if payload.department not in DEPARTMENTS:
        raise HTTPException(status_code=422, detail="Select a department from the department list.")
    if payload.email.endswith("@omnitrain.demo"):
        raise HTTPException(status_code=422, detail="The demo email domain is reserved.")
    if db.query(User.id).filter(func.lower(User.email) == payload.email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    linked_trainer = None
    if payload.designation in {"Lead Trainer", "Sr. Trainer", "Trainer"}:
        linked_trainer = db.query(Trainer).filter(func.lower(Trainer.email) == payload.email).first()
        if linked_trainer and linked_trainer.department != payload.department:
            raise HTTPException(status_code=422, detail="Department must match the linked trainer record.")

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        designation=payload.designation,
        department=payload.department,
        trainer_id=linked_trainer.id if linked_trainer else None,
        status="pending",
        is_demo=False,
    )
    db.add(user)
    db.flush()
    db.add(ActivityLog(
        actor=user.full_name,
        action="account_access_requested",
        module="Access Governance",
        details=f"{user.designation} access requested for {user.department}",
    ))
    db.commit()
    return {
        "status": user.status,
        "message": "Your account is pending Top Leadership approval. You can sign in after the requested designation is approved.",
    }


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(func.lower(User.email) == payload.email).first()
    password_hash = user.password_hash if user else _DUMMY_PASSWORD_HASH
    if not verify_password(payload.password, password_hash) or user is None:
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    if user.status != "active":
        if user.status == "pending":
            raise HTTPException(status_code=403, detail="Your account is awaiting Top Leadership approval.")
        raise HTTPException(status_code=403, detail="This account is not active.")
    return _session_response(user)


@router.post("/demo-login")
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)):
    return _session_response(_demo_user(payload.role, db), demo=True)


@router.get("/me")
def current_session(principal: dict = Depends(get_current_principal)):
    return principal


@router.get("/access-requests")
def list_access_requests(
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    _require_access_approver(principal)
    users = db.query(User).filter(User.status == "pending", User.is_demo.is_(False)).order_by(User.created_at).all()
    return [{
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "designation": user.designation,
        "department": user.department,
        "created_at": user.created_at,
    } for user in users]


@router.post("/access-requests/{user_id}/{decision}")
def decide_access_request(
    user_id: int,
    decision: str,
    assignment: AccessDecision = Body(default=AccessDecision()),
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    _require_access_approver(principal)
    if decision not in {"approve", "reject"}:
        raise HTTPException(status_code=422, detail="Decision must be approve or reject.")
    user = db.query(User).filter(User.id == user_id, User.is_demo.is_(False)).first()
    if user is None or user.status != "pending":
        raise HTTPException(status_code=404, detail="Pending access request not found.")

    if decision == "approve" and user.designation in {"Lead Trainer", "Sr. Trainer", "Trainer"}:
        trainer = db.get(Trainer, assignment.trainer_id) if assignment.trainer_id else None
        if trainer is None or trainer.department != user.department:
            raise HTTPException(
                status_code=422,
                detail="Assign an active trainer record from the user's department before approval.",
            )
        if trainer.status != "active":
            raise HTTPException(status_code=422, detail="Only active trainer records can be assigned.")
        user.trainer_id = trainer.id
    elif assignment.trainer_id is not None:
        raise HTTPException(status_code=422, detail="Only trainer accounts can be linked to a trainer record.")

    user.status = "active" if decision == "approve" else "rejected"
    if decision == "approve":
        user.approved_at = datetime.now(timezone.utc)
        user.approved_by_user_id = principal["user_id"]
    action = "account_access_approved" if decision == "approve" else "account_access_rejected"
    db.add(ActivityLog(
        actor=principal["display_name"],
        action=action,
        module="Access Governance",
        details=f"{user.email}: {user.designation} · {user.department}",
    ))
    db.commit()
    return {"id": user.id, "status": user.status}
