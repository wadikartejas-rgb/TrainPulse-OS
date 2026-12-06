from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Candidate, ActivityLog
from app.schemas import CandidateCreate, CandidateOut
from app.core.rbac import get_current_principal, scoped_batch_ids

router = APIRouter(prefix="/api/candidates", tags=["Candidates"])

@router.get("", response_model=list[CandidateOut])
def list_candidates(db: Session = Depends(get_db), batch_id: int | None = None,
                    principal: dict = Depends(get_current_principal)):
    q = db.query(Candidate)
    batch_ids = scoped_batch_ids(db, principal)
    if principal["scope"] != "org":
        q = q.filter(Candidate.batch_id.in_(batch_ids)) if batch_ids else q.filter(False)
    if batch_id is not None:
        q = q.filter(Candidate.batch_id == batch_id)
    return q.order_by(Candidate.id).all()

@router.post("", response_model=CandidateOut)
def create_candidate(payload: CandidateCreate, db: Session = Depends(get_db),
                     principal: dict = Depends(get_current_principal)):
    candidate = Candidate(**payload.model_dump())
    db.add(candidate)
    db.flush()
    db.add(ActivityLog(actor=principal["display_name"], action="candidate_handover_created", module="HR Handover",
                       details=f"Candidate {candidate.employee_code} ({candidate.name}) created"))
    db.commit()
    db.refresh(candidate)
    return candidate

@router.patch("/{candidate_id}/handover")
def mark_handover(candidate_id: int, db: Session = Depends(get_db),
                  principal: dict = Depends(get_current_principal)):
    batch_ids = scoped_batch_ids(db, principal)
    candidate_query = db.query(Candidate).filter(Candidate.id == candidate_id)
    if principal["scope"] != "org":
        candidate_query = candidate_query.filter(Candidate.batch_id.in_(batch_ids)) if batch_ids else candidate_query.filter(False)
    candidate = candidate_query.first()
    if not candidate:
        raise HTTPException(404, "Candidate not found")
    candidate.hr_status = "handed_over"
    db.add(ActivityLog(actor=principal["display_name"], action="candidate_handed_over", module="HR Handover",
                       details=f"{candidate.employee_code} handed over to training"))
    db.commit()
    return {"message": "Candidate handed over to training", "candidate_id": candidate_id}
