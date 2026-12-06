from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.rbac import get_current_principal, scoped_batches
from app.database import get_db
from app.models import ActivityLog, QualityAudit


router = APIRouter(prefix="/api/quality-audits", tags=["Quality Audits"])


class QualityAuditCreate(BaseModel):
    batch_id: int = Field(gt=0)
    audit_date: date
    score: float = Field(ge=0, le=100)
    findings: str = Field(default="", max_length=4000)
    action_required: bool = False


@router.get("")
def list_quality_audits(
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    batch_ids = [batch.id for batch in scoped_batches(db, principal).all()]
    query = db.query(QualityAudit).filter(QualityAudit.batch_id.in_(batch_ids)) if batch_ids else db.query(QualityAudit).filter(False)
    return [{
        "id": audit.id,
        "batch_id": audit.batch_id,
        "batch_name": audit.batch.name,
        "audit_date": audit.audit_date,
        "score": audit.score,
        "findings": audit.findings,
        "action_required": audit.action_required,
        "auditor": audit.auditor.full_name,
    } for audit in query.order_by(QualityAudit.audit_date.desc(), QualityAudit.id.desc()).all()]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_quality_audit(
    payload: QualityAuditCreate,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    batch = scoped_batches(db, principal).filter_by(id=payload.batch_id).first()
    if batch is None:
        raise HTTPException(status_code=404, detail="Batch not found in your organizational scope.")
    audit = QualityAudit(
        batch_id=batch.id,
        auditor_user_id=principal["user_id"],
        audit_date=payload.audit_date,
        score=payload.score,
        findings=payload.findings,
        action_required=payload.action_required,
    )
    db.add(audit)
    db.add(ActivityLog(
        actor=principal["display_name"],
        action="quality_audit_recorded",
        module="Quality Audits",
        details=f"{batch.name} audited at {payload.score}%",
    ))
    db.commit()
    db.refresh(audit)
    return {"id": audit.id, "batch_id": audit.batch_id, "audit_date": audit.audit_date, "score": audit.score}
