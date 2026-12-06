from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.rbac import get_current_principal, scoped_batches
from app.database import get_db


router = APIRouter(prefix="/api/vertical-targets", tags=["Vertical Targets"])


@router.get("")
def list_vertical_targets(
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    verticals = {}
    for batch in scoped_batches(db, principal).all():
        department = batch.trainer.department
        vertical = verticals.setdefault(department, {
            "department": department,
            "batch_count": 0,
            "target_headcount": 0,
            "achieved_headcount": 0,
            "target_pass_rate_total": 0,
        })
        vertical["batch_count"] += 1
        vertical["target_headcount"] += batch.target_headcount
        vertical["achieved_headcount"] += len(batch.candidates)
        vertical["target_pass_rate_total"] += batch.target_pass_rate
    result = list(verticals.values())
    for vertical in result:
        vertical["target_pass_rate"] = round(
            vertical.pop("target_pass_rate_total") / vertical["batch_count"], 1
        )
    return result
