"""Bulk order models. Counters: submitted/approved/rejected/accepted/paid stay separate."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field

OrderStatus = Literal["open", "shortage_window", "completed", "cancelled"]


class OrderCreate(BaseModel):
    crop: str = Field(min_length=2, max_length=80)
    quantity_required_kg: float = Field(gt=0, le=5_000_000)
    price_per_kg: float = Field(gt=0, le=100000)
    quality: str = Field(min_length=2, max_length=80)
    delivery_location: str = Field(min_length=2, max_length=120)
    delivery_address: str = Field(default="", max_length=240)
    deadline: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    notes: str = Field(default="", max_length=500)


class Order(BaseModel):
    id: str
    order_code: str
    buyer_id: str
    buyer_name: str
    buyer_phone: str = ""
    crop: str
    quantity_required_kg: float
    price_per_kg: float
    quality: str
    delivery_location: str
    delivery_address: str = ""
    deadline: str
    notes: str = ""
    status: OrderStatus = "open"
    submitted_kg: float = 0.0
    approved_kg: float = 0.0
    rejected_kg: float = 0.0
    accepted_kg: float = 0.0
    paid_kg: float = 0.0
    remaining_kg: float = 0.0
    deadline_notified: bool = False
    target_notified: bool = False
    shortage_window_end: Optional[str] = None
    buyer_payment_status: Literal["unpaid", "paid"] = "unpaid"
    buyer_paid_amount: float = 0.0
    buyer_payment_id: Optional[str] = None
    created_at: Optional[datetime] = None


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
    shortage_window_end: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class PublicOrder(BaseModel):
    order_code: str
    crop: str
    quantity_required_kg: float
    approved_kg: float
    price_per_kg: float
    quality: str
    delivery_location: str
    deadline: str
    buyer_name: str
    status: OrderStatus
