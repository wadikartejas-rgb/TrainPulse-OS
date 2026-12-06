from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database import get_db
from app.models import Batch, Trainer, User


OVERVIEW = ["overview"]
BATCHES = ["overview", "batches", "attendance", "attendance_write", "assessments"]
TEAM_TOOLS = [
    "overview", "batches", "attendance", "attendance_write", "assessments",
    "workspace", "integrations", "ai_reports",
]
TEAM_MANAGEMENT = [
    "team_sla", "discipline_logs", "activity_logs", "assigned_tasks", "work_allocation",
]
DEPARTMENT_MANAGEMENT = ["assigned_tasks", "work_allocation", "ai_reports"]
ANALYTICS = ["overview", "analytics", "batches", "attendance"]
TOP_LEADERSHIP_MODULES = [
    "overview", "executive_roi", "vertical_analytics", "attrition_analytics",
    "analytics", "batches", "attendance", "activity_logs", "access_approvals",
    "ai_reports", "work_allocation",
]
DEPARTMENTS = [
    "Voice Training",
    "Non-Voice Training",
    "Quality & Process",
    "Training",
    "Operations",
    "Human Resources",
    "Finance",
    "Customer Support",
]
TRAINING_FACULTY_ROLES = {"Lead Trainer", "Sr. Trainer", "Trainer"}
MANAGEMENT_ROLES = {"Training Manager", "Training AM"}
DEPARTMENT_HEAD_ROLES = {"Operation Head", "HR Head", "Quality Head", "Training Head"}
WORK_ALLOCATION_CHAIN = {
    "CEO": {"VP"},
    "VP": DEPARTMENT_HEAD_ROLES,
    "HR Head": {"Training Head"},
    "Operation Head": {"Training Head", "Training Manager"},
    "Quality Head": {"Training Manager", "Lead Trainer"},
    "Training Head": MANAGEMENT_ROLES,
    "Training Manager": {"Training AM"} | TRAINING_FACULTY_ROLES,
    "Training AM": TRAINING_FACULTY_ROLES,
    "Lead Trainer": {"Trainer"},
    "Sr. Trainer": {"Trainer"},
}


def _role(tier, display_name, email, modules, scope="org", department=None, trainer_email=None):
    return {
        "tier": tier,
        "display_name": display_name,
        "email": email,
        "modules": modules,
        "scope": scope,
        "department": department,
        "trainer_email": trainer_email,
    }


DEMO_ROLES = {
    "CEO": _role("Top Leadership (C-Suite)", "Ananya Rao", "ananya.rao@omnitrain.demo", TOP_LEADERSHIP_MODULES),
    "VP": _role("Top Leadership (C-Suite)", "Vikram Mehta", "vikram.mehta@omnitrain.demo", TOP_LEADERSHIP_MODULES),
    "Operation Head": _role(
        "Department Heads", "Kavita Nair", "kavita.nair@omnitrain.demo",
        ANALYTICS + DEPARTMENT_MANAGEMENT + [
            "team_sla", "discipline_logs", "candidate_handover",
            "handover_approvals", "vertical_targets",
        ],
        department="Non-Voice Training",
    ),
    "HR Head": _role(
        "Department Heads", "Ritu Sharma", "ritu.sharma@omnitrain.demo",
        OVERVIEW + DEPARTMENT_MANAGEMENT + [
            "candidate_handover", "manage_handover", "handover_approvals",
            "batches", "activity_logs",
        ],
    ),
    "Quality Head": _role(
        "Department Heads", "Deepak Joshi", "deepak.joshi@omnitrain.demo",
        ANALYTICS + DEPARTMENT_MANAGEMENT + [
            "discipline_logs", "candidate_handover", "handover_approvals",
            "quality_audits", "vertical_targets",
        ],
        department="Quality & Process",
    ),
    "Training Head": _role(
        "Department Heads", "Arjun Malhotra", "arjun.malhotra@omnitrain.demo",
        TEAM_TOOLS + TEAM_MANAGEMENT + [
            "analytics", "candidate_handover", "handover_approvals",
            "quality_audits", "vertical_targets",
        ],
    ),
    "Training Manager": _role(
        "Management", "Anita Nair", "anita.nair@omnitrain.demo",
        TEAM_TOOLS + TEAM_MANAGEMENT + ["analytics"],
        scope="department", department="Voice Training",
    ),
    "Training AM": _role(
        "Management", "Rahul Mehta", "rahul.mehta.am@omnitrain.demo",
        TEAM_TOOLS + TEAM_MANAGEMENT + ["analytics"],
        scope="department", department="Non-Voice Training",
    ),
    "Lead Trainer": _role(
        "Training Faculty (Delivery)", "Priya Sharma", "priya.sharma.lead@omnitrain.demo",
        BATCHES + ["workspace", "integrations", "ai_reports", "assigned_tasks"],
        scope="trainer", trainer_email="priya.sharma@omnitrain.demo",
    ),
    "Sr. Trainer": _role(
        "Training Faculty (Delivery)", "Rahul Mehta", "rahul.mehta.sr@omnitrain.demo",
        BATCHES + ["workspace", "integrations", "ai_reports", "assigned_tasks"],
        scope="trainer", trainer_email="rahul.mehta@omnitrain.demo",
    ),
    "Trainer": _role(
        "Training Faculty (Delivery)", "Sneha Patil", "sneha.patil.trainer@omnitrain.demo",
        BATCHES + ["workspace", "integrations", "ai_reports", "assigned_tasks"],
        scope="trainer", trainer_email="sneha.patil@omnitrain.demo",
    ),
}

_bearer = HTTPBearer(auto_error=False)


def principal_for_user(user: User) -> dict:
    config = DEMO_ROLES.get(user.designation)
    if config is None and user.designation == "Admin" and user.is_admin:
        config = _role("Administration", user.full_name, user.email, OVERVIEW)
    if config is None:
        raise HTTPException(status_code=403, detail="This account has no assigned workspace role.")
    if user.is_admin or user.designation in {"CEO", "VP", "HR Head", "Training Head"}:
        scope = "org"
    elif user.designation in TRAINING_FACULTY_ROLES:
        scope = "trainer"
    else:
        scope = "department"
    return {
        "user_id": user.id,
        "role": user.designation,
        "tier": config["tier"],
        "display_name": user.full_name,
        "email": user.email,
        "modules": list(config["modules"]),
        "scope": scope,
        "department": user.department,
        "trainer_id": user.trainer_id,
        "demo": user.is_demo,
        "is_admin": user.is_admin,
    }


def is_support_admin(principal: dict) -> bool:
    return principal.get("is_admin", False) is True or principal.get("role") in {"CEO", "VP", "Admin"}


def role_catalog() -> list[dict]:
    return [
        {
            "role": role,
            "tier": config["tier"],
            "display_name": config["display_name"],
            "email": config["email"],
        }
        for role, config in DEMO_ROLES.items()
    ]


def get_current_principal(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> dict:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Sign in to continue.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized
    try:
        claims = decode_access_token(credentials.credentials)
    except ValueError:
        raise unauthorized
    user_id = claims.get("user_id")
    if not isinstance(user_id, int):
        raise unauthorized
    email = claims.get("email")
    if isinstance(email, str):
        user = db.query(User).filter(func.lower(User.email) == email.lower()).first()
        if user is not None and any(
            claims.get(field) != getattr(user, user_field)
            for field, user_field in (
                ("designation", "designation"),
                ("full_name", "full_name"),
            )
        ):
            raise unauthorized
    else:
        user = db.get(User, user_id)
    if user is None or user.status != "active":
        raise unauthorized
    return principal_for_user(user)


def authorize_request(
    request: Request,
    principal: dict = Depends(get_current_principal),
) -> dict:
    path = request.url.path
    method = request.method
    if path.startswith("/api/support/tickets"):
        if method == "PATCH" and not is_support_admin(principal):
            raise HTTPException(status_code=403, detail="Only Top Leadership or Support Admins can update support tickets.")
        return principal
    if path.startswith("/api/candidates") and method != "GET":
        required_any = {"manage_handover"}
        if path.endswith("/handover"):
            required_any.add("handover_approvals")
        if not required_any.intersection(principal["modules"]):
            raise HTTPException(status_code=403, detail="Your role cannot approve or manage candidate handovers.")
        return principal
    if path.startswith("/api/candidates") and method == "GET":
        required_any = {"candidate_handover", "attendance", "assessments"}
        if not required_any.intersection(principal["modules"]):
            raise HTTPException(status_code=403, detail="Your role cannot access candidate records.")
        return principal
    if path.startswith("/api/batches/") and method != "GET":
        can_allocate_candidates = "manage_handover" in principal["modules"] or (
            "work_allocation" in principal["modules"]
            and principal["role"] not in {"CEO", "VP"}
        )
        if not can_allocate_candidates:
            raise HTTPException(status_code=403, detail="Your role cannot allocate candidates.")
        return principal
    if path.startswith("/api/analytics"):
        if path.endswith("/executive-roi"):
            required = "executive_roi"
        elif path.endswith("/overview"):
            required = "overview"
        elif path.endswith("/attrition"):
            required = "attrition_analytics"
        else:
            required = "analytics"
    elif path.startswith("/api/attendance"):
        required = "attendance_write" if method != "GET" else "attendance"
    elif path.startswith("/api/assessments"):
        required = "assessments"
    elif path.startswith("/api/workspace"):
        required = "workspace"
    elif path.startswith("/api/tasks/assignees") or path == "/api/tasks/categories":
        required = "work_allocation"
    elif path.startswith("/api/tasks"):
        required_any = {"assigned_tasks", "work_allocation"}
        if not required_any.intersection(principal["modules"]):
            raise HTTPException(status_code=403, detail="Your role cannot access assigned tasks.")
        if method == "POST" and "work_allocation" not in principal["modules"]:
            raise HTTPException(status_code=403, detail="Your role cannot allocate tasks.")
        return principal
    elif path.startswith("/api/access-requests"):
        required = "access_approvals"
    elif path.startswith("/api/quality-audits"):
        required = "quality_audits"
    elif path.startswith("/api/vertical-targets"):
        required = "vertical_targets"
    elif path.startswith("/api/batches"):
        required = "batches"
    elif path.startswith("/api/trainers"):
        required_any = {"analytics", "team_sla", "executive_roi"}
        if not required_any.intersection(principal["modules"]):
            raise HTTPException(status_code=403, detail="Your role cannot view trainer data.")
        return principal
    elif path.startswith("/api/activities"):
        required_any = {"activity_logs", "discipline_logs"}
        if not required_any.intersection(principal["modules"]):
            raise HTTPException(status_code=403, detail="Your role cannot view activity logs.")
        return principal
    elif path.startswith("/api/reports"):
        required = "ai_reports"
    elif path.startswith("/api/integrations"):
        required = "integrations"
    else:
        raise HTTPException(status_code=403, detail="This resource is not available to your role.")
    if required not in principal["modules"]:
        raise HTTPException(status_code=403, detail="Your role cannot access this module.")
    return principal


def scoped_trainer_ids(db: Session, principal: dict) -> list[int] | None:
    if principal["scope"] == "org":
        return None
    if principal["scope"] == "trainer":
        trainer_id = principal.get("trainer_id")
        return [trainer_id] if trainer_id and db.get(Trainer, trainer_id) else []
    return [
        trainer_id
        for (trainer_id,) in db.query(Trainer.id).filter(
            Trainer.department == principal["department"]
        ).all()
    ]


def scoped_batches(db: Session, principal: dict):
    query = db.query(Batch)
    trainer_ids = scoped_trainer_ids(db, principal)
    if trainer_ids is not None:
        query = query.filter(Batch.trainer_id.in_(trainer_ids)) if trainer_ids else query.filter(False)
    return query


def scoped_batch_ids(db: Session, principal: dict) -> list[int]:
    return [batch_id for (batch_id,) in scoped_batches(db, principal).with_entities(Batch.id).all()]
