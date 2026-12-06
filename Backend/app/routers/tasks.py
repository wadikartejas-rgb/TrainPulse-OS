from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.core.rbac import (
    DEPARTMENTS,
    TRAINING_FACULTY_ROLES,
    WORK_ALLOCATION_CHAIN,
    get_current_principal,
    scoped_batches,
)
from app.database import get_db
from app.models import ActivityLog, Task, Trainer, User


router = APIRouter(prefix="/api/tasks", tags=["Work Allocation"])

TRAINING_DEPARTMENTS = {
    department for department in DEPARTMENTS if "Training" in department
}
TASK_CATEGORIES_BY_ROLE = {
    "CEO": ["Strategic Initiative", "Executive Review"],
    "VP": ["Department Target Review", "Strategic Initiative"],
    "HR Head": ["Candidate Batch Handover"],
    "Operation Head": ["Floor Readiness & Refresher"],
    "Quality Head": ["Quality Audit & Certification"],
    "Training Head": ["Vertical Target & Delivery Review"],
    "Training Manager": ["Batch Delivery & Attendance", "Daily Compliance Review"],
    "Training AM": ["Batch Delivery & Attendance", "Daily Compliance Review"],
    "Lead Trainer": ["Trainer Mentoring & Session Coaching"],
    "Sr. Trainer": ["Trainer Mentoring & Session Coaching"],
}
TASK_CATEGORIES_BY_DEPARTMENT = {
    "Human Resources": ["Candidate Batch Handover"],
    "Quality & Process": ["Quality Audit & Certification"],
    "Operations": ["Floor Readiness & Refresher"],
    "Training": ["Batch Delivery & Attendance"],
    "Voice Training": ["Batch Delivery & Attendance"],
    "Non-Voice Training": ["Batch Delivery & Attendance"],
}


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=4000)
    category: str = Field(default="General Task", min_length=1, max_length=100)
    assignee_user_id: int = Field(gt=0)
    task_type: Literal["task", "batch_target", "report_deadline"] = "task"
    batch_id: int | None = None
    target_value: int | None = Field(default=None, gt=0)
    due_date: date | None = None

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("A title is required.")
        return normalized


class TaskUpdate(BaseModel):
    status: str = Field(pattern="^(pending|open|in_progress|completed|done)$")


_STATUS_TO_DATABASE = {
    "pending": "open",
    "open": "open",
    "in_progress": "in_progress",
    "completed": "done",
    "done": "done",
}
_STATUS_FROM_DATABASE = {"open": "pending", "in_progress": "in_progress", "done": "completed"}


def _team_assignees(db: Session, principal: dict) -> list[User]:
    allowed_roles = WORK_ALLOCATION_CHAIN.get(principal["role"], set())
    if not allowed_roles:
        return []

    query = db.query(User).filter(
        User.status == "active",
        User.designation.in_(allowed_roles),
    )
    role = principal["role"]
    if role == "Operation Head":
        query = query.filter(
            (User.designation == "Training Head")
            | (User.department == principal["department"])
        )
    elif role in {"Quality Head", "Training Manager", "Training AM", "Lead Trainer", "Sr. Trainer"}:
        query = query.filter(User.department == principal["department"])
    elif role == "Training Head":
        query = query.filter(User.department.in_(TRAINING_DEPARTMENTS))

    users = query.order_by(User.full_name).all()
    trainer_ids = {user.trainer_id for user in users if user.designation in TRAINING_FACULTY_ROLES}
    trainers = {
        trainer.id: trainer
        for trainer in db.query(Trainer).filter(
            Trainer.id.in_(trainer_ids),
            Trainer.status == "active",
        ).all()
    } if trainer_ids else {}
    return [
        user for user in users
        if user.designation not in TRAINING_FACULTY_ROLES
        or (
            user.trainer_id in trainers
            and trainers[user.trainer_id].department == user.department
        )
    ]

def _task_categories(principal: dict) -> list[str]:
    categories = TASK_CATEGORIES_BY_ROLE.get(principal["role"])
    if categories is None:
        categories = TASK_CATEGORIES_BY_DEPARTMENT.get(principal["department"], [])
    return [*categories, "General Task"]


def _task_data(task: Task, db: Session) -> dict:
    assignee = db.get(User, task.assignee_user_id)
    creator = db.get(User, task.created_by_user_id)
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "category": task.category,
        "task_type": task.task_type,
        "target_value": task.target_value,
        "status": _STATUS_FROM_DATABASE.get(task.status, "pending"),
        "due_date": task.due_date,
        "batch_id": task.batch_id,
        "assignee_user_id": task.assignee_user_id,
        "assignee_name": assignee.full_name if assignee else "Former user",
        "assignee_designation": assignee.designation if assignee else None,
        "created_by": creator.full_name if creator else "Former user",
        "created_at": task.created_at,
        "updated_at": task.updated_at,
    }


@router.get("/assignees")
def list_assignees(
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    return [{
        "id": user.id,
        "name": user.full_name,
        "designation": user.designation,
        "department": user.department,
    } for user in _team_assignees(db, principal)]

@router.get("/categories")
def list_task_categories(principal: dict = Depends(get_current_principal)):
    return _task_categories(principal)


@router.get("")
def list_tasks(
    view: Literal["assigned", "delegated"] = "assigned",
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    query = db.query(Task)
    if view == "assigned":
        query = query.filter(Task.assignee_user_id == principal["user_id"])
    else:
        if "work_allocation" not in principal["modules"]:
            raise HTTPException(status_code=403, detail="Your role cannot view delegated tasks.")
        assignee_ids = [user.id for user in _team_assignees(db, principal)]
        if not assignee_ids:
            return []
        query = query.filter(
            Task.created_by_user_id == principal["user_id"],
            Task.assignee_user_id.in_(assignee_ids),
        )
    return [_task_data(task, db) for task in query.order_by(Task.due_date, Task.created_at.desc()).all()]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    if "work_allocation" not in principal["modules"]:
        raise HTTPException(status_code=403, detail="Your role cannot allocate team tasks.")
    assignee = next(
        (user for user in _team_assignees(db, principal) if user.id == payload.assignee_user_id),
        None,
    )
    if assignee is None:
        raise HTTPException(status_code=403, detail="You may only assign work within your authorized reporting chain and department.")
    if payload.category not in _task_categories(principal):
        raise HTTPException(status_code=422, detail="Select a task category suggested for your role or department.")
    if payload.task_type == "batch_target" and (payload.batch_id is None or payload.target_value is None):
        raise HTTPException(status_code=422, detail="Batch target assignments require a batch and a target value.")
    if payload.task_type != "batch_target" and payload.target_value is not None:
        raise HTTPException(status_code=422, detail="A target value is only valid for a batch target assignment.")
    if payload.task_type == "report_deadline" and payload.due_date is None:
        raise HTTPException(status_code=422, detail="Report deadlines require a due date.")
    if payload.batch_id is not None:
        batch = scoped_batches(db, principal).filter_by(id=payload.batch_id).first()
        if batch is None:
            raise HTTPException(status_code=404, detail="Batch not found in your organizational scope.")
        batch_trainer = db.get(Trainer, batch.trainer_id)
        if assignee.trainer_id and assignee.trainer_id != batch.trainer_id:
            raise HTTPException(status_code=422, detail="The selected trainer is not assigned to this batch.")
        if not assignee.trainer_id and batch_trainer and assignee.department != batch_trainer.department:
            raise HTTPException(status_code=422, detail="The selected manager does not oversee this batch's department.")
    task = Task(
        title=payload.title,
        description=payload.description,
        category=payload.category,
        task_type=payload.task_type,
        target_value=payload.target_value,
        assignee_user_id=assignee.id,
        created_by_user_id=principal["user_id"],
        batch_id=payload.batch_id,
        due_date=payload.due_date,
    )
    db.add(task)
    db.flush()
    db.add(ActivityLog(
        actor=principal["display_name"],
        action="task_assigned",
        module="Work Allocation",
        details=f"{task.title} assigned to {assignee.full_name} ({task.task_type})",
    ))
    db.commit()
    db.refresh(task)
    return _task_data(task, db)


@router.patch("/{task_id}")
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    if task.assignee_user_id != principal["user_id"]:
        if "work_allocation" not in principal["modules"]:
            raise HTTPException(status_code=404, detail="Task not found.")
        visible_assignees = {user.id for user in _team_assignees(db, principal)}
        if task.assignee_user_id not in visible_assignees:
            raise HTTPException(status_code=404, detail="Task not found.")
    task.status = _STATUS_TO_DATABASE[payload.status]
    db.commit()
    db.refresh(task)
    return _task_data(task, db)
