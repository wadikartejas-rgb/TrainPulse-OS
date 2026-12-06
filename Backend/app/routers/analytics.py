from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Batch, Candidate, Trainer, Attendance, Assessment
from app.core.rbac import get_current_principal, scoped_trainer_ids

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

@router.get("/overview")
def overview(db: Session = Depends(get_db), start_date: date | None = None, end_date: date | None = None,
             trainer_id: int | None = None, principal: dict = Depends(get_current_principal)):
    if principal["role"] == "HR Head":
        return {"total_candidates": db.query(Candidate).count()}
    batches_q = db.query(Batch)
    allowed_trainer_ids = scoped_trainer_ids(db, principal)
    if allowed_trainer_ids is not None:
        batches_q = batches_q.filter(Batch.trainer_id.in_(allowed_trainer_ids)) if allowed_trainer_ids else batches_q.filter(False)
    if trainer_id is not None:
        batches_q = batches_q.filter(Batch.trainer_id == trainer_id)
    batches = batches_q.all()
    batch_ids = [b.id for b in batches]
    candidates_q = db.query(Candidate).filter(Candidate.batch_id.in_(batch_ids)) if batch_ids else db.query(Candidate).filter(False)
    attendance_q = db.query(Attendance).filter(Attendance.batch_id.in_(batch_ids)) if batch_ids else db.query(Attendance).filter(False)
    assessment_q = db.query(Assessment).filter(Assessment.batch_id.in_(batch_ids)) if batch_ids else db.query(Assessment).filter(False)
    if start_date:
        attendance_q = attendance_q.filter(Attendance.attendance_date >= start_date)
        assessment_q = assessment_q.filter(Assessment.assessment_date >= start_date)
    if end_date:
        attendance_q = attendance_q.filter(Attendance.attendance_date <= end_date)
        assessment_q = assessment_q.filter(Assessment.assessment_date <= end_date)
    attendance = attendance_q.all()
    present = sum(1 for x in attendance if x.status in ("present", "late"))
    assessments = assessment_q.all()
    avg_score = round(sum(x.score / x.max_score * 100 for x in assessments) / len(assessments), 1) if assessments else 0
    trainers_q = db.query(Trainer)
    if allowed_trainer_ids is not None:
        trainers_q = trainers_q.filter(Trainer.id.in_(allowed_trainer_ids)) if allowed_trainer_ids else trainers_q.filter(False)
    if trainer_id is not None:
        trainers_q = trainers_q.filter(Trainer.id == trainer_id)
    trainers = trainers_q.all()
    trainer_rows = []
    for t in trainers:
        own = [b for b in batches if b.trainer_id == t.id]
        own_ids = [b.id for b in own]
        own_candidates = db.query(Candidate).filter(Candidate.batch_id.in_(own_ids)).count() if own_ids else 0
        trainer_rows.append({"trainer": t.name, "batches": len(own), "candidates": own_candidates})
    return {
        "total_trainers": len(trainers),
        "active_batches": sum(1 for b in batches if b.status == "in_progress"),
        "total_candidates": candidates_q.count(),
        "attendance_rate": round(present / len(attendance) * 100, 1) if attendance else 0,
        "average_assessment_score": avg_score,
        "target_headcount": sum(b.target_headcount for b in batches),
        "achieved_headcount": candidates_q.count(),
        "trainer_performance": trainer_rows,
        "batch_performance": [{"batch": b.name, "target": b.target_headcount, "achieved": len(b.candidates),
                               "trainer": b.trainer.name} for b in batches]
    }

@router.get("/attrition")
def attrition():
    return {
        "available": False,
        "message": "Attrition reporting requires employee exit and retention events, which are not yet captured.",
    }

@router.get("/executive-roi")
def executive_roi(db: Session = Depends(get_db), principal: dict = Depends(get_current_principal)):
    if principal["role"] not in {"CEO", "VP"} or "executive_roi" not in principal["modules"]:
        raise HTTPException(status_code=403, detail="Only Top Leadership can view company-wide ROI metrics.")
    metrics = overview(db=db, principal=principal)
    target = metrics["target_headcount"]
    achieved = metrics["achieved_headcount"]
    return {
        **metrics,
        "operational_roi_proxy": round(achieved / target * 100, 1) if target else 0,
        "financial_roi_available": False,
    }
