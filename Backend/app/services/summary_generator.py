import re

from app.core.config import OPENAI_API_KEY, OPENAI_MODEL


def generate_summary(title: str, content: str) -> tuple[str, str]:
    if OPENAI_API_KEY:
        from openai import OpenAI

        client = OpenAI(api_key=OPENAI_API_KEY, timeout=15)
        response = client.chat.completions.create(
            model=OPENAI_MODEL,
            temperature=0.2,
            messages=[
                {
                    "role": "system",
                    "content": "Summarize only the supplied material. Preserve facts and numbers; do not invent details.",
                },
                {"role": "user", "content": f"Title: {title}\n\nMaterial:\n{content[:12000]}"},
            ],
        )
        summary = response.choices[0].message.content
        if not summary or not summary.strip():
            raise ValueError("The configured AI provider returned an empty summary.")
        return summary.strip(), "ai"

    normalized = re.sub(r"\s+", " ", content).strip()
    if not normalized:
        return f"{title}: no source content was provided.", "local"
    sentences = re.split(r"(?<=[.!?])\s+", normalized)
    excerpt = " ".join(sentences[:3])[:700]
    return f"{title}: {excerpt}", "local"
