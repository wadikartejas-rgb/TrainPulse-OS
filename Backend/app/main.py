import os
import sys
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

BACKEND_DIR = str(Path(__file__).resolve().parents[1])
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.database import Base, engine
from app.seed import seed_database, seed_demo_accounts
from app.core.rbac import authorize_request
from app.routers import (
    assessments,
    attendance,
    auth,
    batches,
    candidates,
    trainers,
    analytics,
    reports,
    integrations,
    activities,
    quality_audits,
    tasks,
    vertical_targets,
    workspace,
    support,
)

app = FastAPI(
    title="TrainPulse OS API",
    description="Unified BPO Training & Ops Intelligence with role-scoped workspaces, HR handover, analytics, and AI Excel reporting.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "*")],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    migrate_user_admin_column()
    migrate_work_allocation_columns()
    seed_database()
    seed_demo_accounts()


def migrate_work_allocation_columns():
    if "tasks" not in inspect(engine).get_table_names():
        return
    columns = {column["name"] for column in inspect(engine).get_columns("tasks")}
    with engine.begin() as connection:
        if "task_type" not in columns:
            connection.execute(text(
                "ALTER TABLE tasks ADD COLUMN task_type VARCHAR(30) NOT NULL DEFAULT 'task'"
            ))
        if "target_value" not in columns:
            connection.execute(text("ALTER TABLE tasks ADD COLUMN target_value INTEGER"))
        if "category" not in columns:
            connection.execute(text(
                "ALTER TABLE tasks ADD COLUMN category VARCHAR(100) NOT NULL DEFAULT 'General Task'"
            ))


def migrate_user_admin_column():
    if "users" not in inspect(engine).get_table_names():
        return
    columns = {column["name"] for column in inspect(engine).get_columns("users")}
    if "is_admin" not in columns:
        with engine.begin() as connection:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT FALSE"
            ))

@app.get("/")
def root():
    return {"application": "TrainPulse OS", "status": "running", "docs": "/docs"}

@app.get("/api/health")
def health():
    return {"status": "healthy"}

app.include_router(auth.router)
for router in (candidates.router, batches.router, trainers.router, analytics.router,
               reports.router, integrations.router, activities.router, workspace.router,
               tasks.router, attendance.router, assessments.router, quality_audits.router,
               vertical_targets.router, support.router):
    app.include_router(router, dependencies=[Depends(authorize_request)])
