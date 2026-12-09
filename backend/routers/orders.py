"""Bulk order routes. Buyer creates; farmers browse open orders; admin sees all."""

import uuid
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import require_roles
from lib.db import db
from lib.notify import notify_admins, notify_user
from models.orders import Order, OrderCreate, OrderStatusUpdate, PublicOrder

router = APIRouter(prefix="/orders", tags=["orders"])

APP_TZ = ZoneInfo(__import__("os").environ.get("APP_TZ", "Asia/Kolkata"))
CONTRIBUTABLE_STATUSES = ["open", "shortage_window"]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def order_doc_to_model(doc: dict) -> Order:
    doc = dict(doc)
    doc.pop("_id", None)
    doc["remaining_kg"] = max(
        0.0, doc.get("quantity_required_kg", 0) - (doc.get("submitted_kg", 0) - doc.get("rejected_kg", 0))
    )
    return Order(**doc)


async def maybe_send_deadline_reminders() -> None:
    """Runs inside order listings: one reminder per order when the deadline is within 2 days."""
    soon = (datetime.now(APP_TZ) + timedelta(days=2)).strftime("%Y-%m-%d")
    today = datetime.now(APP_TZ).strftime("%Y-%m-%d")
    async for order in db.orders.find(
        {"deadline": {"$lte": soon, "$gte": today}, "status": "open", "deadline_notified": False}
    ):
        await db.orders.update_one({"id": order["id"]}, {"$set": {"deadline_notified": True}})
        msg = f"Order {order['order_code']} ({order['crop']}) closes on {order['deadline']}."
        await notify_user(order["buyer_id"], "deadline", "Order deadline approaching", msg, order["id"])
        await notify_admins("deadline", "Order deadline approaching", msg, order["id"])


@router.post("", response_model=Order, status_code=201)
async def create_order(input: OrderCreate, user: dict = Depends(require_roles("buyer"))):
    order = {
        "id": str(uuid.uuid4()),
        "order_code": "HP-" + uuid.uuid4().hex[:6].upper(),
        "buyer_id": user["id"],
        "buyer_name": user["name"],
        "buyer_phone": user.get("phone", ""),
        **input.model_dump(),
        "status": "open",
        "submitted_kg": 0.0,
        "approved_kg": 0.0,
        "rejected_kg": 0.0,
        "accepted_kg": 0.0,
        "paid_kg": 0.0,
        "deadline_notified": False,
        "target_notified": False,
        "created_at": _now(),
    }
    await db.orders.insert_one(order)
    await notify_admins(
        "order", "New bulk order posted",
        f"{user['name']} posted {input.quantity_required_kg:,.0f} kg of {input.crop}.", order["id"],
    )
    return order_doc_to_model(order)


@router.get("/public", response_model=list[PublicOrder])
async def public_orders():
    """Homepage preview — open orders only, limited fields, no auth."""
    docs = await db.orders.find({"status": {"$in": CONTRIBUTABLE_STATUSES}}).sort("created_at", -1).to_list(12)
    return [
        PublicOrder(
            order_code=d["order_code"], crop=d["crop"], quantity_required_kg=d["quantity_required_kg"],
            approved_kg=d.get("approved_kg", 0), price_per_kg=d["price_per_kg"], quality=d["quality"],
            delivery_location=d["delivery_location"], deadline=d["deadline"], buyer_name=d["buyer_name"],
            status=d["status"],
        )
        for d in docs
    ]


@router.get("", response_model=list[Order])
async def list_orders(user: dict = Depends(require_roles("farmer", "buyer", "admin"))):
    await maybe_send_deadline_reminders()
    if user["role"] == "buyer":
        docs = await db.orders.find({"buyer_id": user["id"]}).sort("created_at", -1).to_list(200)
    elif user["role"] == "farmer":
        docs = await db.orders.find({"status": {"$in": CONTRIBUTABLE_STATUSES}}).sort("created_at", -1).to_list(200)
    else:
        docs = await db.orders.find().sort("created_at", -1).to_list(500)
    return [order_doc_to_model(d) for d in docs]


@router.get("/{order_id}", response_model=Order)
async def get_order(order_id: str, user: dict = Depends(require_roles("farmer", "buyer", "admin"))):
    order = await db.orders.find_one({"$or": [{"id": order_id}, {"order_code": order_id}]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    # Object check: a buyer may only read their own orders (404, not 403 — don't leak existence).
    if user["role"] == "buyer" and order["buyer_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    if user["role"] == "farmer" and order["status"] == "cancelled":
        raise HTTPException(status_code=404, detail="Order not found")
    return order_doc_to_model(order)


@router.patch("/{order_id}/status", response_model=Order)
async def update_order_status(order_id: str, input: OrderStatusUpdate, user: dict = Depends(require_roles("buyer", "admin"))):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if user["role"] == "buyer" and order["buyer_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    if order["status"] in ("completed", "cancelled"):
        raise HTTPException(status_code=409, detail="This order is already closed")

    window_end = input.shortage_window_end
    if input.status == "shortage_window":
        # Agreed final shortage-supply window on the SAME order — never a new order.
        window_end = window_end or (datetime.now(APP_TZ) + timedelta(days=7)).strftime("%Y-%m-%d")
    update: dict = {"status": input.status}
    if window_end:
        update["shortage_window_end"] = window_end
    await db.orders.update_one({"id": order_id}, {"$set": update})
    order.update(update)

    if input.status in ("completed", "cancelled", "shortage_window"):
        farmer_ids = await db.contributions.distinct("farmer_id", {"order_id": order_id})
        verb = {
            "completed": "is complete",
            "cancelled": "has been cancelled",
            "shortage_window": f"entered a shortage-supply window until {window_end}",
        }[input.status]
        for fid in farmer_ids:
            await notify_user(fid, "order", f"Order {order['order_code']} {verb}",
                              f"{order['crop']} for {order['buyer_name']}: the order {verb}.", order_id)
    return order_doc_to_model(order)
