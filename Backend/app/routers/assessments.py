from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.core.rbac import get_current_principal, scoped_batches, scoped_batch_ids
from app.database import get_db
from app.models import ActivityLog, Assessment, Candidate


router = APIRouter(prefix="/api/assessments", tags=["Assessments"])


class AssessmentWrite(BaseModel):
    candidate_id: int = Field(gt=0)
    batch_id: int = Field(gt=0)
    assessment_name: str = Field(min_length=1, max_length=120)
    assessment_date: date
    score: float = Field(ge=0)
    max_score: float = Field(gt=0)

    @field_validator("assessment_name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("An assessment name is required.")
        return normalized


@router.get("")
def list_assessments(
    batch_id: int | None = None,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    batch_ids = scoped_batch_ids(db, principal)
    query = db.query(Assessment).filter(Assessment.batch_id.in_(batch_ids)) if batch_ids else db.query(Assessment).filter(False)
    if batch_id is not None:
        query = query.filter(Assessment.batch_id == batch_id)
    return [{
        "id": item.id,
        "candidate_id": item.candidate_id,
        "candidate_name": item.candidate.name,
        "batch_id": item.batch_id,
        "batch_name": item.batch.name,
        "assessment_name": item.assessment_name,
        "assessment_date": item.assessment_date,
        "score": item.score,
        "max_score": item.max_score,
    } for item in query.order_by(Assessment.assessment_date.desc(), Assessment.id.desc()).all()]


@router.post("")
def create_assessment(
    payload: AssessmentWrite,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    batch = scoped_batches(db, principal).filter_by(id=payload.batch_id).first()
    candidate = db.query(Candidate).filter(
        Candidate.id == payload.candidate_id,
        Candidate.batch_id == payload.batch_id,
    ).first()
    if batch is None or candidate is None:
        raise HTTPException(status_code=404, detail="Candidate or batch not found in your scope.")
    if payload.score > payload.max_score:
        raise HTTPException(status_code=422, detail="Score cannot exceed the maximum score.")
    item = Assessment(
        candidate_id=candidate.id,
        batch_id=batch.id,
        assessment_name=payload.assessment_name,
        assessment_date=payload.assessment_date,
        score=payload.score,
        max_score=payload.max_score,
    )
    db.add(item)
    db.add(ActivityLog(
        actor=principal["display_name"],
        action="assessment_recorded",
        module="Assessments",
        details=f"{candidate.employee_code} scored {payload.score}/{payload.max_score}",
    ))
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "candidate_id": item.candidate_id,
        "batch_id": item.batch_id,
        "assessment_name": item.assessment_name,
        "assessment_date": item.assessment_date,
        "score": item.score,
        "max_score": item.max_score,
    }
