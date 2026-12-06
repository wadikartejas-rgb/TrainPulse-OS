from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import ActivityLog, Trainer
from app.core.rbac import get_current_principal, scoped_trainer_ids

router = APIRouter(prefix="/api/activities", tags=["Activity Logs"])

@router.get("")
def list_activities(db: Session = Depends(get_db), limit: int = 100,
                    principal: dict = Depends(get_current_principal)):
    limit = max(1, min(limit, 500))
    query = db.query(ActivityLog)
    if principal["role"] == "HR Head":
        query = query.filter(ActivityLog.module == "HR Handover")
    elif principal["scope"] != "org" or principal["role"] not in {"CEO", "VP"}:
        trainer_ids = scoped_trainer_ids(db, principal)
        actor_names = [principal["display_name"]]
        if trainer_ids is None:
            actor_names.extend(name for (name,) in db.query(Trainer.name).all())
        elif trainer_ids:
            actor_names.extend(name for (name,) in db.query(Trainer.name).filter(Trainer.id.in_(trainer_ids)).all())
        query = query.filter(ActivityLog.actor.in_(actor_names)) if actor_names else query.filter(False)
    rows = query.order_by(ActivityLog.created_at.desc()).limit(limit).all()
    return [{"id": x.id, "actor": x.actor, "action": x.action, "module": x.module,
             "details": x.details, "created_at": x.created_at, "success": x.success} for x in rows]
