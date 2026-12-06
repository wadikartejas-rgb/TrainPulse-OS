from datetime import date, timedelta
import re
import statistics

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Attendance, Assessment, Batch, ActivityLog, Candidate
from app.core.rbac import get_current_principal, scoped_batch_ids, scoped_batches
from app.services.ai_parser import parse_report_request
from app.services.excel_generator import build_document_workbook, build_workbook
from app.services.summary_generator import generate_summary

router = APIRouter(prefix="/api/reports", tags=["AI Reports"])

class ReportPrompt(BaseModel):
    prompt: str = Field(min_length=5, max_length=1500)
    actor: str = "Trainer"

class DocumentExport(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    content: str = Field(default="", max_length=20000)

def _safe_filename(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]+", "_", value).strip("_")[:64] or "trainpulse_export"


def _summary_result(title: str, content: str) -> dict:
    summary, engine = generate_summary(title, content)
    return {"title": title, "summary": summary, "engine": engine}


@router.post("/chat-to-excel")
def chat_to_excel(payload: ReportPrompt, db: Session = Depends(get_db),
                  principal: dict = Depends(get_current_principal)):
    filters = parse_report_request(payload.prompt)
    batch = None
    if filters["batch_name"]:
        batch = scoped_batches(db, principal).filter(Batch.name.ilike(filters["batch_name"])).first()
        if not batch:
            raise HTTPException(404, f"Batch '{filters['batch_name']}' was not found in your workspace.")
    attendance_q = db.query(Attendance).options(
        joinedload(Attendance.batch).joinedload(Batch.trainer),
        joinedload(Attendance.candidate)
    ).filter(Attendance.attendance_date.between(filters["start_date"], filters["end_date"]))
    assessment_q = db.query(Assessment).options(
        joinedload(Assessment.batch).joinedload(Batch.trainer),
        joinedload(Assessment.candidate)
    ).filter(Assessment.assessment_date.between(filters["start_date"], filters["end_date"]))
    allowed_batch_ids = scoped_batch_ids(db, principal)
    if principal["scope"] != "org":
        if allowed_batch_ids:
            attendance_q = attendance_q.filter(Attendance.batch_id.in_(allowed_batch_ids))
            assessment_q = assessment_q.filter(Assessment.batch_id.in_(allowed_batch_ids))
        else:
            attendance_q = attendance_q.filter(False)
            assessment_q = assessment_q.filter(False)
    if batch:
        attendance_q = attendance_q.filter(Attendance.batch_id == batch.id)
        assessment_q = assessment_q.filter(Assessment.batch_id == batch.id)
    attendance = attendance_q.all() if filters["include_attendance"] else []
    assessments = assessment_q.all() if filters["include_assessments"] else []
    output = build_workbook(payload.prompt, filters, attendance, assessments)
    db.add(ActivityLog(actor=principal["display_name"], action="ai_excel_report_generated", module="AI Reports",
                       details=f"Report generated: {len(attendance)} attendance rows, {len(assessments)} assessment rows"))
    db.commit()
    filename = f"trainpulse_report_{date.today().isoformat()}.xlsx"
    return StreamingResponse(output, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": f'attachment; filename="{filename}"',
                                      "X-Report-Attendance-Rows": str(len(attendance)),
                                      "X-Report-Assessment-Rows": str(len(assessments))})


@router.post("/summary")
def summarize_document(payload: DocumentExport, principal: dict = Depends(get_current_principal)):
    return _summary_result(payload.title, payload.content)


@router.post("/export-document")
def export_document(payload: DocumentExport, principal: dict = Depends(get_current_principal)):
    output = build_document_workbook(payload.title, payload.content)
    filename = f"{_safe_filename(payload.title)}.xlsx"
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/batches/{batch_id}/summary")
def summarize_batch(
    batch_id: int,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    batch = scoped_batches(db, principal).filter(Batch.id == batch_id).first()
    if batch is None:
        raise HTTPException(status_code=404, detail="Batch not found in your organizational scope.")

    start_date = date.today() - timedelta(days=30)
    end_date = date.today()
    attendance = db.query(Attendance).filter(
        Attendance.batch_id == batch.id,
        Attendance.attendance_date.between(start_date, end_date),
    ).all()
    assessments = db.query(Assessment).filter(
        Assessment.batch_id == batch.id,
        Assessment.assessment_date.between(start_date, end_date),
    ).all()
    present_rate = round(
        sum(row.status == "present" for row in attendance) / len(attendance) * 100,
        1,
    ) if attendance else None
    assessment_scores = [
        row.score / row.max_score * 100
        for row in assessments if row.max_score
    ]
    facts = {
        "batch": batch.name,
        "process": batch.process_name,
        "trainer": batch.trainer.name,
        "status": batch.status,
        "current_headcount": db.query(Candidate).filter(Candidate.batch_id == batch.id).count(),
        "committed_target_headcount": batch.target_headcount,
        "attendance_records_last_30_days": len(attendance),
        "attendance_present_rate_last_30_days": present_rate,
        "assessment_records_last_30_days": len(assessments),
        "average_assessment_percentage_last_30_days": round(statistics.mean(assessment_scores), 1)
        if assessment_scores else None,
    }
    result = _summary_result(
        f"{batch.name} delivery summary",
        str(facts),
    )
    result["facts"] = facts
    return result


@router.get("/batches/{batch_id}/xlsx")
def export_batch_report(
    batch_id: int,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    batch = scoped_batches(db, principal).filter(Batch.id == batch_id).first()
    if batch is None:
        raise HTTPException(status_code=404, detail="Batch not found in your organizational scope.")

    end_date = date.today()
    start_date = end_date - timedelta(days=30)
    attendance = db.query(Attendance).options(
        joinedload(Attendance.batch).joinedload(Batch.trainer),
        joinedload(Attendance.candidate),
    ).filter(
        Attendance.batch_id == batch.id,
        Attendance.attendance_date.between(start_date, end_date),
    ).all()
    assessments = db.query(Assessment).options(
        joinedload(Assessment.batch).joinedload(Batch.trainer),
        joinedload(Assessment.candidate),
    ).filter(
        Assessment.batch_id == batch.id,
        Assessment.assessment_date.between(start_date, end_date),
    ).all()
    filters = {
        "batch_name": batch.name,
        "start_date": start_date,
        "end_date": end_date,
    }
    output = build_workbook(
        f"{batch.name} attendance and assessment report",
        filters,
        attendance,
        assessments,
    )
    filename = f"{_safe_filename(batch.name)}_report.xlsx"
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
