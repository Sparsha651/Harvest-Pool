"""Notification + broadcast models."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


class Notification(BaseModel):
    id: str
    user_id: str
    type: str
    title: str
    message: str
    read: bool = False
    order_id: Optional[str] = None
    created_at: Optional[datetime] = None


class BroadcastRequest(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    message: str = Field(min_length=2, max_length=500)
    audience: Literal["farmers", "buyers", "all"] = "all"
