import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = Path("/tmp") if os.getenv("VERCEL") else BASE_DIR
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'omnitrain.db'}")
SECRET_KEY = (
    os.getenv("JWT_SECRET")
    or os.getenv("RBAC_TOKEN_SECRET")
    or "trainpulse-os-production-secret-key-2026"
)
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
REPORT_DIR = Path(os.getenv("REPORT_DIR", str(DATA_DIR / "generated_reports")))
REPORT_DIR.mkdir(parents=True, exist_ok=True)
