from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field

class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

class CandidateCreate(BaseModel):
    employee_code: str
    name: str
    email: str
    experience_type: str = "Fresher"
    previous_experience_years: float = 0
    hr_status: str = "cleared"
    handover_date: date
    joining_date: date
    batch_id: int | None = None

class CandidateOut(ORMModel):
    id: int
    employee_code: str
    name: str
    email: str
    experience_type: str
    hr_status: str
    joining_date: date
    batch_id: int | None

class AttendanceCreate(BaseModel):
    candidate_id: int
    batch_id: int
    attendance_date: date
    status: str = Field(pattern="^(present|absent|late|leave)$")

class AssessmentCreate(BaseModel):
    candidate_id: int
    batch_id: int
    assessment_name: str
    assessment_date: date
    score: float = Field(ge=0)
    max_score: float = Field(gt=0)

class ActivityOut(ORMModel):
    id: int
    actor: str
    action: str
    module: str
    details: str
    created_at: datetime
    success: bool
