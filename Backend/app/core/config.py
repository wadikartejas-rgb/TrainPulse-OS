import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'omnitrain.db'}")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
REPORT_DIR = Path(os.getenv("REPORT_DIR", str(BASE_DIR / "generated_reports")))
REPORT_DIR.mkdir(parents=True, exist_ok=True)
