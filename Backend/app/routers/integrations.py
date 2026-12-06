from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import ActivityLog
from app.core.rbac import get_current_principal
from app.services.integration_service import list_integrations, mock_action

router = APIRouter(prefix="/api/integrations", tags=["Integrations"])

class IntegrationAction(BaseModel):
    action: str
    payload: dict = {}
    actor: str = "Trainer"

@router.get("")
def integrations():
    return list_integrations()

@router.post("/{provider}/actions")
def run_action(provider: str, request: IntegrationAction, db: Session = Depends(get_db),
               principal: dict = Depends(get_current_principal)):
    try:
        result = mock_action(provider, request.action, request.payload)
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    db.add(ActivityLog(actor=principal["display_name"], action=f"{provider}_{request.action}", module="Integrations",
                       details=str(request.payload)))
    db.commit()
    return result
