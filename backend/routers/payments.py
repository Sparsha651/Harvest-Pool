"""Real payments via Razorpay.

1. Buyer pays the platform (admin's Razorpay account) once an order's quantity is
   fully accepted: amount = accepted_kg x price_per_kg. Checkout runs in the browser;
   the backend creates the Razorpay order and verifies the signature (never trusts the client).
2. Admin pays each farmer their share (accepted qty x price) either automatically via
   RazorpayX Payouts (needs RAZORPAYX_ACCOUNT_NUMBER) or by recording a manual payout.

Keys come from env: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAYX_ACCOUNT_NUMBER.
Without keys every endpoint answers with a clear "not configured" message.
"""

import os
import uuid
from datetime import datetime, timezone
from typing import Literal, Optional

import httpx
import razorpay
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from lib.auth import require_roles
from lib.db import db
from lib.notify import notify_admins, notify_user

router = APIRouter(tags=["payments"])
EPS = 1e-6


def _keys() -> tuple[str, str]:
    return os.environ.get("RAZORPAY_KEY_ID", ""), os.environ.get("RAZORPAY_KEY_SECRET", "")


def _client() -> razorpay.Client:
    key_id, secret = _keys()
    if not key_id or not secret:
        raise HTTPException(status_code=503, detail="Online payments are not configured yet (Razorpay keys missing)")
    return razorpay.Client(auth=(key_id, secret))


def _now() -> datetime:
    return datetime.now(timezone.utc)


class PaymentConfig(BaseModel):
    enabled: bool
    key_id: str = ""
    payouts_enabled: bool = False


class CheckoutResponse(BaseModel):
    razorpay_order_id: str
    amount: int  # paise
    currency: str = "INR"
    key_id: str
    order_code: str
    buyer_name: str
    buyer_email: str
    buyer_phone: str


class VerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class PayoutRequest(BaseModel):
    mode: Literal["auto", "manual"] = "auto"
    reference: Optional[str] = Field(default=None, max_length=80)


@router.get("/payments/config", response_model=PaymentConfig)
async def payment_config():
    key_id, secret = _keys()
    enabled = bool(key_id and secret)
    return PaymentConfig(
        enabled=enabled,
        key_id=key_id if enabled else "",
        payouts_enabled=enabled and bool(os.environ.get("RAZORPAYX_ACCOUNT_NUMBER")),
    )


async def _payable_order(order_id: str, user: dict) -> dict:
    order = await db.orders.find_one({"id": order_id})
    if not order or order["buyer_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.get("buyer_payment_status") == "paid":
        raise HTTPException(status_code=409, detail="This order is already paid")
    open_reviews = await db.contributions.count_documents({"order_id": order_id, "status": {"$in": ["pending", "approved"]}})
    if open_reviews:
        raise HTTPException(status_code=409, detail="Confirm or reject every contribution before paying")
    accepted = order.get("accepted_kg", 0)
    fully = accepted >= order["quantity_required_kg"] - EPS
    if accepted <= 0 or not (fully or order["status"] == "completed"):
        raise HTTPException(status_code=409, detail="Payment unlocks once the full quantity is accepted (or the order is marked completed)")
    return order


@router.post("/orders/{order_id}/checkout", response_model=CheckoutResponse)
async def create_checkout(order_id: str, user: dict = Depends(require_roles("buyer"))):
    order = await _payable_order(order_id, user)
    amount = int(round(order["accepted_kg"] * order["price_per_kg"] * 100))
    client = _client()
    try:
        rzp_order = client.order.create({
            "amount": amount, "currency": "INR", "receipt": order["order_code"][:40],
            "notes": {"order_id": order["id"], "buyer_id": user["id"]},
        })
    except Exception:
        raise HTTPException(status_code=502, detail="Razorpay could not create the payment — check the keys and try again")
    await db.orders.update_one({"id": order_id}, {"$set": {"razorpay_order_id": rzp_order["id"], "checkout_amount": amount}})
    return CheckoutResponse(
        razorpay_order_id=rzp_order["id"], amount=amount, key_id=_keys()[0], order_code=order["order_code"],
        buyer_name=user["name"], buyer_email=user["email"], buyer_phone=user.get("phone", ""),
    )


@router.post("/orders/{order_id}/verify-payment")
async def verify_payment(order_id: str, input: VerifyRequest, user: dict = Depends(require_roles("buyer"))):
    order = await db.orders.find_one({"id": order_id, "buyer_id": user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.get("razorpay_order_id") != input.razorpay_order_id:
        raise HTTPException(status_code=400, detail="Payment does not belong to this order")
    try:
        _client().utility.verify_payment_signature({
            "razorpay_order_id": input.razorpay_order_id,
            "razorpay_payment_id": input.razorpay_payment_id,
            "razorpay_signature": input.razorpay_signature,
        })
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Payment signature check failed — no payment recorded")

    amount = order.get("checkout_amount", 0) / 100
    updated = await db.orders.find_one_and_update(
        {"id": order_id, "buyer_payment_status": {"$ne": "paid"}},
        {"$set": {"buyer_payment_status": "paid", "buyer_paid_amount": amount,
                  "buyer_payment_id": input.razorpay_payment_id, "buyer_paid_at": _now()}},
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        return {"ok": True, "already": True}
    await db.buyer_payments.insert_one({
        "id": str(uuid.uuid4()), "order_id": order_id, "order_code": order["order_code"],
        "buyer_id": user["id"], "buyer_name": user["name"], "amount": amount,
        "razorpay_order_id": input.razorpay_order_id, "razorpay_payment_id": input.razorpay_payment_id,
        "created_at": _now(),
    })

    # Admin gets the payment + every farmer's share to pay out.
    shares = await db.contributions.find({"order_id": order_id, "status": "accepted"}).to_list(500)
    lines = "; ".join(f"{c['farmer_name']} ₹{c['quantity_kg'] * c['price_per_kg']:,.0f}" for c in shares)
    await notify_admins("buyer_payment", f"Buyer payment received — {order['order_code']}",
                        f"{user['name']} paid ₹{amount:,.0f} for {order['crop']}. Farmer shares to pay: {lines}", order_id)
    await notify_user(user["id"], "payment", "Payment successful", f"₹{amount:,.0f} paid for {order['order_code']}.", order_id)
    for fid in {c["farmer_id"] for c in shares}:
        await notify_user(fid, "payment", "Buyer has paid", f"The buyer paid for {order['order_code']}. Your payout is being processed by the admin.", order_id)
    return {"ok": True}


async def _razorpayx_payout(farmer: dict, amount_paise: int, idempotency_key: str) -> dict:
    """RazorpayX: contact -> fund account (bank, cached on the farmer) -> IMPS payout."""
    key_id, secret = _keys()
    account_number = os.environ.get("RAZORPAYX_ACCOUNT_NUMBER", "")
    payout = farmer.get("payout") or {}
    async with httpx.AsyncClient(base_url="https://api.razorpay.com/v1", auth=(key_id, secret), timeout=30) as http:
        fund_account_id = farmer.get("rzp_fund_account_id")
        if not fund_account_id:
            contact = (await http.post("/contacts", json={
                "name": payout.get("account_holder_name") or farmer["name"], "email": farmer.get("email"),
                "contact": farmer.get("phone"), "type": "vendor", "reference_id": farmer["id"][:40],
            })).raise_for_status().json()
            fund = (await http.post("/fund_accounts", json={
                "contact_id": contact["id"], "account_type": "bank_account",
                "bank_account": {"name": payout.get("account_holder_name") or farmer["name"],
                                 "ifsc": payout.get("ifsc"), "account_number": payout.get("bank_account_number")},
            })).raise_for_status().json()
            fund_account_id = fund["id"]
            await db.users.update_one({"id": farmer["id"]}, {"$set": {"rzp_fund_account_id": fund_account_id}})
        res = await http.post("/payouts", headers={"X-Payout-Idempotency": idempotency_key}, json={
            "account_number": account_number, "fund_account_id": fund_account_id, "amount": amount_paise,
            "currency": "INR", "mode": "IMPS", "purpose": "payout", "queue_if_low_balance": True,
            "reference_id": idempotency_key[:40], "narration": "Harvest Pool payout",
        })
        res.raise_for_status()
        return res.json()


@router.post("/contributions/{contribution_id}/pay")
async def pay_farmer(contribution_id: str, input: PayoutRequest, user: dict = Depends(require_roles("admin"))):
    c = await db.contributions.find_one({"id": contribution_id})
    if not c:
        raise HTTPException(status_code=404, detail="Contribution not found")
    if c["status"] != "accepted":
        raise HTTPException(status_code=409, detail="Only accepted contributions can be paid")
    if c.get("payment_status") == "paid":
        raise HTTPException(status_code=409, detail="This farmer is already paid for this contribution")
    order = await db.orders.find_one({"id": c["order_id"]})
    if not order or order.get("buyer_payment_status") != "paid":
        raise HTTPException(status_code=409, detail="Wait for the buyer's payment before paying farmers")
    farmer = await db.users.find_one({"id": c["farmer_id"]})
    if not farmer or not farmer.get("payout"):
        raise HTTPException(status_code=409, detail="This farmer has no payout details on file")

    amount = round(c["quantity_kg"] * c["price_per_kg"], 2)
    # Claim the contribution first so two clicks can never pay twice.
    claimed = await db.contributions.find_one_and_update(
        {"id": contribution_id, "payment_status": "unpaid"}, {"$set": {"payment_status": "processing"}},
    )
    if not claimed:
        raise HTTPException(status_code=409, detail="A payout for this contribution is already in progress")

    method, reference, status = "manual", input.reference or "", "recorded"
    if input.mode == "auto":
        if not os.environ.get("RAZORPAYX_ACCOUNT_NUMBER") or not all(_keys()):
            await db.contributions.update_one({"id": contribution_id}, {"$set": {"payment_status": "unpaid"}})
            raise HTTPException(status_code=503, detail="Automatic payouts need RazorpayX (account number + keys) — record a manual payout instead")
        try:
            res = await _razorpayx_payout(farmer, int(round(amount * 100)), contribution_id)
            method, reference, status = "razorpayx", res.get("id", ""), res.get("status", "processing")
        except Exception as exc:
            await db.contributions.update_one({"id": contribution_id}, {"$set": {"payment_status": "unpaid"}})
            detail = ""
            if isinstance(exc, httpx.HTTPStatusError):
                detail = (exc.response.json().get("error", {}) or {}).get("description", "") if exc.response.content else ""
            raise HTTPException(status_code=502, detail=f"RazorpayX payout failed{': ' + detail if detail else ''}")

    await db.payments.insert_one({
        "id": str(uuid.uuid4()), "contribution_id": contribution_id, "order_id": c["order_id"],
        "order_code": c["order_code"], "farmer_id": c["farmer_id"], "farmer_name": c["farmer_name"],
        "amount": amount, "status": status, "method": method, "reference": reference,
        "recorded_by": user.get("email", "admin"), "created_at": _now(),
    })
    await db.contributions.update_one({"id": contribution_id}, {"$set": {"payment_status": "paid"}})
    await db.orders.update_one({"id": c["order_id"]}, {"$inc": {"paid_kg": c["quantity_kg"]}})
    await notify_user(c["farmer_id"], "payment", "Payout sent",
                      f"₹{amount:,.0f} for {c['order_code']} ({c['quantity_kg']:,.1f} kg) — {method}{' ref ' + reference if reference else ''}.",
                      c["order_id"])
    return {"ok": True, "method": method, "status": status, "reference": reference, "amount": amount}
