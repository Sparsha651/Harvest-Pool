"""Contribution models — one farmer's pledge against one buyer bulk order."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field

from models.ai import AiAssessment

ContributionStatus = Literal["pending", "approved", "rejected", "accepted"]


class ContributionCreate(BaseModel):
    order_id: str
    quantity_kg: float = Field(gt=0, le=1_000_000)
    quality_notes: str = Field(default="", max_length=500)
    image_id: Optional[str] = None


class Contribution(BaseModel):
    id: str
    order_id: str
    order_code: str
    buyer_id: str
    buyer_name: str = ""
    farmer_id: str
    farmer_name: str
    farmer_phone: str = ""
    crop: str
    quantity_kg: float
    price_per_kg: float
    quality_notes: str = ""
    status: ContributionStatus = "pending"
    payment_status: Literal["unpaid", "processing", "paid"] = "unpaid"
    image_id: Optional[str] = None
    image_url: Optional[str] = None
    ai_assessment: Optional[AiAssessment] = None
    estimated_earnings: float = 0.0
    decided_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
