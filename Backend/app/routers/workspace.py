from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.core.rbac import get_current_principal
from app.database import get_db
from app.models import WorkspaceDraft, WorkspaceNote


router = APIRouter(prefix="/api/workspace", tags=["Private Workspace"])


class WorkspaceItemInput(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    content: str = Field(default="", max_length=20000)

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("A title is required.")
        return normalized


def _item_data(item) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "content": item.content,
        "created_at": item.created_at,
        "updated_at": item.updated_at,
    }


@router.get("/notes")
def list_notes(db: Session = Depends(get_db), principal: dict = Depends(get_current_principal)):
    items = db.query(WorkspaceNote).filter(
        WorkspaceNote.user_id == principal["user_id"]
    ).order_by(WorkspaceNote.updated_at.desc()).all()
    return [_item_data(item) for item in items]


@router.post("/notes", status_code=status.HTTP_201_CREATED)
def create_note(
    payload: WorkspaceItemInput,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    item = WorkspaceNote(user_id=principal["user_id"], title=payload.title, content=payload.content)
    db.add(item)
    db.commit()
    db.refresh(item)
    return _item_data(item)


@router.patch("/notes/{item_id}")
def update_note(
    item_id: int,
    payload: WorkspaceItemInput,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    item = db.query(WorkspaceNote).filter(
        WorkspaceNote.id == item_id,
        WorkspaceNote.user_id == principal["user_id"],
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Workspace note not found.")
    item.title = payload.title
    item.content = payload.content
    db.commit()
    db.refresh(item)
    return _item_data(item)


@router.delete("/notes/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(
    item_id: int,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    item = db.query(WorkspaceNote).filter(
        WorkspaceNote.id == item_id,
        WorkspaceNote.user_id == principal["user_id"],
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Workspace note not found.")
    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/drafts")
def list_drafts(db: Session = Depends(get_db), principal: dict = Depends(get_current_principal)):
    items = db.query(WorkspaceDraft).filter(
        WorkspaceDraft.user_id == principal["user_id"]
    ).order_by(WorkspaceDraft.updated_at.desc()).all()
    return [_item_data(item) for item in items]


@router.post("/drafts", status_code=status.HTTP_201_CREATED)
def create_draft(
    payload: WorkspaceItemInput,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    item = WorkspaceDraft(user_id=principal["user_id"], title=payload.title, content=payload.content)
    db.add(item)
    db.commit()
    db.refresh(item)
    return _item_data(item)


@router.patch("/drafts/{item_id}")
def update_draft(
    item_id: int,
    payload: WorkspaceItemInput,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    item = db.query(WorkspaceDraft).filter(
        WorkspaceDraft.id == item_id,
        WorkspaceDraft.user_id == principal["user_id"],
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Workspace draft not found.")
    item.title = payload.title
    item.content = payload.content
    db.commit()
    db.refresh(item)
    return _item_data(item)


@router.delete("/drafts/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_draft(
    item_id: int,
    db: Session = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    item = db.query(WorkspaceDraft).filter(
        WorkspaceDraft.id == item_id,
        WorkspaceDraft.user_id == principal["user_id"],
    ).first()
    if item is None:
        raise HTTPException(status_code=404, detail="Workspace draft not found.")
    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
