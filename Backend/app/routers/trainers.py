from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Trainer, Batch
from app.core.rbac import get_current_principal, scoped_trainer_ids

router = APIRouter(prefix="/api/trainers", tags=["Trainers"])

@router.get("")
def list_trainers(db: Session = Depends(get_db), principal: dict = Depends(get_current_principal)):
    trainer_ids = scoped_trainer_ids(db, principal)
    query = db.query(Trainer)
    if trainer_ids is not None:
        query = query.filter(Trainer.id.in_(trainer_ids)) if trainer_ids else query.filter(False)
    return [{"id": t.id, "name": t.name, "email": t.email, "department": t.department, "status": t.status,
             "batch_count": db.query(Batch).filter(Batch.trainer_id == t.id).count()} for t in query.all()]
