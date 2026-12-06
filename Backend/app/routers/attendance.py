from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.rbac import get_current_principal, scoped_batches, scoped_batch_ids
from app.database import get_db
from app.models import ActivityLog, Attendance, Candidate


router = APIRouter(prefix="/api/attendance", tags=["Attendance"])


class AttendanceWrite(BaseModel):
    candidate_id: int = Field(gt=0)
    batch_id: int = Field(gt=0)
    attendance_date: date
    status: str = Field(pattern="^(present|absent|late|leave)$")


@router.get("")
def attendance_register(
    attendance_date: date | None = None,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    attendance_date = attendance_date or date.today()
    batch_ids = scoped_batch_ids(db, principal)
    candidates_query = db.query(Candidate).filter(Candidate.batch_id.in_(batch_ids)) if batch_ids else db.query(Candidate).filter(False)
    candidates = candidates_query.order_by(Candidate.batch_id, Candidate.name).all()
    attendance = db.query(Attendance).filter(
        Attendance.batch_id.in_(batch_ids) if batch_ids else False,
        Attendance.attendance_date == attendance_date,
    ).all()
    by_candidate = {row.candidate_id: row for row in attendance}
    return [{
        "candidate_id": candidate.id,
        "employee_code": candidate.employee_code,
        "candidate_name": candidate.name,
        "batch_id": candidate.batch_id,
        "batch_name": candidate.batch.name if candidate.batch else "Unassigned",
        "attendance_date": attendance_date,
        "status": by_candidate[candidate.id].status if candidate.id in by_candidate else None,
    } for candidate in candidates]


@router.post("")
def mark_attendance(
    payload: AttendanceWrite,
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
    row = db.query(Attendance).filter(
        Attendance.candidate_id == candidate.id,
        Attendance.attendance_date == payload.attendance_date,
    ).first()
    if row:
        row.status = payload.status
        row.batch_id = batch.id
    else:
        row = Attendance(
            candidate_id=candidate.id,
            batch_id=batch.id,
            attendance_date=payload.attendance_date,
            status=payload.status,
        )
        db.add(row)
    db.add(ActivityLog(
        actor=principal["display_name"],
        action="attendance_recorded",
        module="Attendance",
        details=f"{candidate.employee_code} marked {payload.status} for {payload.attendance_date}",
    ))
    db.commit()
    return {"candidate_id": candidate.id, "status": row.status, "attendance_date": row.attendance_date}
