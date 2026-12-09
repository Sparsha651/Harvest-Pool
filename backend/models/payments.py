"""Demo payment record. No real money moves — clearly labelled demo records."""

from datetime import datetime

from pydantic import BaseModel


class PaymentRecord(BaseModel):
    id: str
    contribution_id: str
    order_id: str
    order_code: str = ""
    farmer_id: str
    farmer_name: str = ""
    amount: float
    status: str = "recorded"
    method: str = "manual"
    reference: str = ""
    recorded_by: str = ""
    created_at: None | datetime = None
