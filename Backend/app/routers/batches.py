from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import ActivityLog, Batch, Candidate
from app.core.rbac import get_current_principal, scoped_batches, scoped_batch_ids

router = APIRouter(prefix="/api/batches", tags=["Batches"])

@router.get("")
def list_batches(db: Session = Depends(get_db), principal: dict = Depends(get_current_principal)):
    result = []
    for b in scoped_batches(db, principal).all():
        result.append({"id": b.id, "name": b.name, "process_name": b.process_name, "trainer_id": b.trainer_id,
                       "trainer": b.trainer.name, "start_date": b.start_date, "end_date": b.end_date,
                       "target_headcount": b.target_headcount, "candidate_count": len(b.candidates), "status": b.status})
    return result

@router.post("/{batch_id}/allocate/{candidate_id}")
def allocate_candidate(batch_id: int, candidate_id: int, db: Session = Depends(get_db),
                       principal: dict = Depends(get_current_principal)):
    batch = scoped_batches(db, principal).filter(Batch.id == batch_id).first()
    candidate = db.get(Candidate, candidate_id)
    if not batch or not candidate:
        raise HTTPException(404, "Batch or candidate not found")
    if principal["scope"] != "org" and candidate.batch_id not in scoped_batch_ids(db, principal):
        raise HTTPException(404, "Candidate not found in your organizational scope.")
    candidate.batch_id = batch_id
    db.add(ActivityLog(actor=principal["display_name"], action="candidate_allocated",
                       module="HR Handover", details=f"{candidate.employee_code} allocated to {batch.name}"))
    db.commit()
    return {"message": f"{candidate.name} allocated to {batch.name}"}
