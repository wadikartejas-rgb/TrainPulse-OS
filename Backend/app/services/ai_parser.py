import re
from datetime import date, timedelta
from app.core.config import OPENAI_API_KEY, OPENAI_MODEL

def parse_report_request(prompt: str) -> dict:
    """Parse a safe, constrained report request. Uses an LLM when configured and a deterministic fallback otherwise."""
    if OPENAI_API_KEY:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=OPENAI_API_KEY, timeout=2.5)
            response = client.chat.completions.create(
                model=OPENAI_MODEL,
                temperature=0,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": (
                        "Extract report filters as JSON only. Allowed keys: batch_name, start_date, end_date, "
                        "include_attendance, include_assessments. Dates must be YYYY-MM-DD. Never create SQL. "
                        "If a date is absent, use the last 30 days. If batch absent, use all batches."
                    )},
                    {"role": "user", "content": prompt[:1500]}
                ]
            )
            import json
            data = json.loads(response.choices[0].message.content)
            return _validate(data)
        except Exception:
            pass

    today = date.today()
    start, end = today - timedelta(days=30), today
    iso_dates = re.findall(r"\b(20\d{2}-\d{2}-\d{2})\b", prompt)
    if len(iso_dates) >= 2:
        start, end = date.fromisoformat(iso_dates[0]), date.fromisoformat(iso_dates[1])
    elif len(iso_dates) == 1:
        end = date.fromisoformat(iso_dates[0])
        start = end - timedelta(days=30)
    else:
        # Supports requests such as "Dec 1 to Dec 10" in the current year.
        match = re.search(r"(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})\s+to\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})", prompt, re.I)
        if match:
            from datetime import datetime
            year = today.year
            start = datetime.strptime(f"{match.group(1)} {match.group(2)} {year}", "%b %d %Y").date()
            end = datetime.strptime(f"{match.group(3)} {match.group(4)} {year}", "%b %d %Y").date()
    batch_match = re.search(r"\b(batch\s+[a-z0-9_-]+)\b", prompt, re.I)
    return _validate({
        "batch_name": batch_match.group(1).title() if batch_match else None,
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "include_attendance": "attendance" in prompt.lower() or "both" in prompt.lower(),
        "include_assessments": any(x in prompt.lower() for x in ("assessment", "score", "both"))
    })

def _validate(data: dict) -> dict:
    from datetime import date, timedelta
    today = date.today()
    try:
        start = date.fromisoformat(str(data.get("start_date", today - timedelta(days=30))))
        end = date.fromisoformat(str(data.get("end_date", today)))
    except ValueError:
        start, end = today - timedelta(days=30), today
    if end < start:
        start, end = end, start
    if (end - start).days > 366:
        start = end - timedelta(days=366)
    name = data.get("batch_name")
    if name is not None:
        name = str(name)[:80]
    return {
        "batch_name": name,
        "start_date": start,
        "end_date": end,
        "include_attendance": bool(data.get("include_attendance", True)),
        "include_assessments": bool(data.get("include_assessments", True))
    }
