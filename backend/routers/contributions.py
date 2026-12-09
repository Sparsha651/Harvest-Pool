"""Contribution routes — the core business process with atomic quantity guards.

Counters on the order stay separate: submitted / approved / rejected / accepted / paid.
Pending contributions reserve capacity (prevents over-allocation); rejection releases it.
"""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument

from lib.auth import require_roles
from lib.db import db
from lib.notify import notify_admins, notify_user
from models.contributions import Contribution, ContributionCreate

router = APIRouter(prefix="/contributions", tags=["contributions"])

OPEN_STATUSES = ["open", "shortage_window"]


def _now() -> datetime:
    return datetime.now(timezone.utc)


GRADE_RANK = {"A": 3, "B": 2, "C": 1}


def required_grade(quality: str) -> str:
    """'Grade B - Standard' -> 'B' (defaults to C = any grade)."""
    parts = quality.strip().upper().split()
    return parts[1][:1] if len(parts) > 1 and parts[0] == "GRADE" and parts[1][:1] in GRADE_RANK else "C"


def ai_gate_problem(ai: dict, order: dict) -> str | None:
    if not ai.get("ok"):
        return "AI photo check did not complete — try again before contributing"
    if not ai.get("matches_expected"):
        return f"AI check: the photo does not show {order['crop']} — upload a clear photo of the ordered crop"
    need = required_grade(order.get("quality", ""))
    got = (ai.get("grade") or "C").upper()
    if GRADE_RANK.get(got, 0) < GRADE_RANK[need]:
        return f"AI check: visible quality is Grade {got}, but this order needs Grade {need} or better"
    return None


async def _release(order_id: str, qty: float) -> None:
    await db.orders.update_one({"id": order_id}, {"$inc": {"submitted_kg": -qty}})


def contribution_to_model(doc: dict) -> Contribution:
    doc = dict(doc)
    doc.pop("_id", None)
    return Contribution(**doc)


@router.post("", response_model=Contribution, status_code=201)
async def create_contribution(input: ContributionCreate, user: dict = Depends(require_roles("farmer"))):
    order = await db.orders.find_one({"id": input.order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # Atomic capacity guard: pending reserves capacity, so submitted - rejected + qty must fit.
    reserved = order.get("submitted_kg", 0) - order.get("rejected_kg", 0)
    if order["status"] not in OPEN_STATUSES:
        raise HTTPException(status_code=409, detail="This order is no longer accepting contributions")
    if reserved + input.quantity_kg > order["quantity_required_kg"] + 1e-9:
        remaining = max(0.0, order["quantity_required_kg"] - reserved)
        raise HTTPException(
            status_code=409,
            detail=f"Only {remaining:,.1f} kg remains for this order — reduce your quantity",
        )

    reserved_doc = await db.orders.find_one_and_update(
        {
            "id": input.order_id,
            "status": {"$in": OPEN_STATUSES},
            "$expr": {
                "$lte": [
                    {"$add": ["$submitted_kg", input.quantity_kg]},
                    {"$add": ["$quantity_required_kg", "$rejected_kg"]},
                ]
            },
        },
        {"$inc": {"submitted_kg": input.quantity_kg}},
        return_document=ReturnDocument.AFTER,
    )
    if not reserved_doc:
        raise HTTPException(status_code=409, detail="This order just filled up or closed — refresh and try again")

    # Optional crop photo: must exist and belong to this farmer (object check).
    # The AI assessment is copied from the SERVER-held result on the image, and only
    # when it was run against this order's crop — never from the request body.
    image_id = None
    image_url = None
    ai_assessment = None
    if input.image_id:
        image = await db.crop_images.find_one({"id": input.image_id, "uploaded_by": user["id"]})
        if image:
            image_id = image["id"]
            image_url = f"/api/uploads/{image_id}"
            if image.get("ai_assessment") and image.get("ai_expected_crop") == order["crop"]:
                ai_assessment = image["ai_assessment"]

    if not ai_assessment:
        await _release(order["id"], input.quantity_kg)
        raise HTTPException(status_code=400, detail="Upload a crop photo and run the AI check for this order before contributing")
    problem = ai_gate_problem(ai_assessment, order)
    if problem:
        await _release(order["id"], input.quantity_kg)
        raise HTTPException(status_code=400, detail=problem)

    contribution = {
        "id": str(uuid.uuid4()),
        "order_id": order["id"],
        "order_code": order["order_code"],
        "buyer_id": order["buyer_id"],
        "buyer_name": order["buyer_name"],
        "farmer_id": user["id"],
        "farmer_name": user["name"],
        "farmer_phone": user.get("phone", ""),
        "crop": order["crop"],
        "quantity_kg": input.quantity_kg,
        # Price comes from the order server-side — never from the client.
        "price_per_kg": order["price_per_kg"],
        "quality_notes": input.quality_notes.strip(),
        "status": "pending",
        "payment_status": "unpaid",
        "image_id": image_id,
        "image_url": image_url,
        "ai_assessment": ai_assessment,
        "estimated_earnings": round(input.quantity_kg * order["price_per_kg"], 2),
        "created_at": _now(),
    }
    await db.contributions.insert_one(contribution)

    await notify_user(
        order["buyer_id"], "contribution", "New farmer contribution",
        f"{user['name']} pledged {input.quantity_kg:,.1f} kg of {order['crop']} to {order['order_code']}.",
        order["id"],
    )
    return contribution_to_model(contribution)


@router.get("/mine", response_model=list[Contribution])
async def my_contributions(user: dict = Depends(require_roles("farmer"))):
    docs = await db.contributions.find({"farmer_id": user["id"]}).sort("created_at", -1).to_list(300)
    return [contribution_to_model(d) for d in docs]


@router.get("", response_model=list[Contribution])
async def list_contributions(order_id: str, user: dict = Depends(require_roles("buyer", "admin"))):
    """Contributions for one order. Buyers may only read their own orders' contributions."""
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if user["role"] == "buyer" and order["buyer_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    docs = await db.contributions.find({"order_id": order_id}).sort("created_at", -1).to_list(500)
    return [contribution_to_model(d) for d in docs]


async def _transition(cid: str, from_status: str, to_status: str) -> dict:
    doc = await db.contributions.find_one_and_update(
        {"id": cid, "status": from_status},
        {"$set": {"status": to_status, "decided_at": _now()}},
        return_document=ReturnDocument.AFTER,
    )
    if not doc:
        raise HTTPException(status_code=409, detail=f"This contribution is no longer {from_status}")
    return doc


async def _load_owned_order(order_id: str, user: dict) -> dict:
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if user["role"] == "buyer" and order["buyer_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.post("/{contribution_id}/approve", response_model=Contribution)
async def approve_contribution(contribution_id: str, user: dict = Depends(require_roles("buyer", "admin"))):
    contribution = await db.contributions.find_one({"id": contribution_id})
    if not contribution:
        raise HTTPException(status_code=404, detail="Contribution not found")
    await _load_owned_order(contribution["order_id"], user)
    if contribution["status"] != "pending":
        raise HTTPException(status_code=409, detail=f"This contribution is already {contribution['status']}")

    # Increment the order FIRST with an over-allocation guard, then flip the contribution.
    order = await db.orders.find_one_and_update(
        {
            "id": contribution["order_id"],
            "$expr": {"$lte": [{"$add": ["$approved_kg", contribution["quantity_kg"]]}, {"$add": ["$quantity_required_kg", 1e-9]}]},
        },
        {"$inc": {"approved_kg": contribution["quantity_kg"]}},
        return_document=ReturnDocument.AFTER,
    )
    if not order:
        raise HTTPException(status_code=409, detail="Approving this would exceed the order quantity")
    try:
        contribution = await _transition(contribution_id, "pending", "approved")
    except HTTPException:
        await db.orders.update_one({"id": contribution["order_id"]}, {"$inc": {"approved_kg": -contribution["quantity_kg"]}})
        raise

    await notify_user(
        contribution["farmer_id"], "contribution", "Contribution approved",
        f"Your {contribution['quantity_kg']:,.1f} kg of {contribution['crop']} for {contribution['order_code']} was approved.",
        contribution["order_id"],
    )
    if not order.get("target_notified") and order["approved_kg"] >= order["quantity_required_kg"] - 1e-9:
        await db.orders.update_one({"id": order["id"]}, {"$set": {"target_notified": True}})
        msg = f"{order['order_code']} ({order['crop']}) has reached its required {order['quantity_required_kg']:,.0f} kg."
        await notify_user(order["buyer_id"], "target", "Order target reached", msg, order["id"])
        await notify_admins("target", "Order target reached", msg, order["id"])
    return contribution_to_model(contribution)


@router.post("/{contribution_id}/reject", response_model=Contribution)
async def reject_contribution(contribution_id: str, user: dict = Depends(require_roles("buyer", "admin"))):
    contribution = await db.contributions.find_one({"id": contribution_id})
    if not contribution:
        raise HTTPException(status_code=404, detail="Contribution not found")
    await _load_owned_order(contribution["order_id"], user)
    contribution = await _transition(contribution_id, "pending", "rejected")
    await db.orders.update_one(
        {"id": contribution["order_id"]},
        {"$inc": {"rejected_kg": contribution["quantity_kg"]}},  # release reserved capacity
    )
    await notify_user(
        contribution["farmer_id"], "contribution", "Contribution rejected",
        f"Your {contribution['quantity_kg']:,.1f} kg of {contribution['crop']} for {contribution['order_code']} was rejected.",
        contribution["order_id"],
    )
    return contribution_to_model(contribution)


@router.post("/{contribution_id}/accept", response_model=Contribution)
async def accept_contribution(contribution_id: str, user: dict = Depends(require_roles("buyer", "admin"))):
    """Buyer confirms the final quantity received and accepted (whole contribution)."""
    contribution = await db.contributions.find_one({"id": contribution_id})
    if not contribution:
        raise HTTPException(status_code=404, detail="Contribution not found")
    await _load_owned_order(contribution["order_id"], user)
    contribution = await _transition(contribution_id, "approved", "accepted")
    await db.orders.update_one(
        {"id": contribution["order_id"]},
        {"$inc": {"accepted_kg": contribution["quantity_kg"]}},
    )
    await notify_user(
        contribution["farmer_id"], "accepted", "Quantity confirmed",
        f"{contribution['buyer_name']} confirmed {contribution['quantity_kg']:,.1f} kg accepted for {contribution['order_code']}.",
        contribution["order_id"],
    )
    return contribution_to_model(contribution)
