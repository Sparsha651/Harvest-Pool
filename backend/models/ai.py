"""AI visual crop assessment result. The LLM is an AID ONLY — it never auto-approves."""

from typing import Optional

from pydantic import BaseModel

AI_DISCLAIMER = (
    "AI visual assessment is only an aid. It cannot measure weight, certify food "
    "safety or guarantee the quality of an entire batch. A human reviews every contribution."
)


class AiAssessment(BaseModel):
    available: bool = False
    ok: bool = False
    crop_identified: Optional[str] = None
    matches_expected: Optional[bool] = None
    quality_score: Optional[int] = None
    grade: Optional[str] = None
    moisture_pct: Optional[float] = None
    defects_pct: Optional[float] = None
    quality_indicators: list[str] = []
    visible_issues: list[str] = []
    summary: str = ""
    message: str = ""
    disclaimer: str = AI_DISCLAIMER
