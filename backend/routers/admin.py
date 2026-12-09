"""Admin-only routes: stats, user lists, payments ledger, broadcast notifications."""

from datetime import datetime

from fastapi import APIRouter, Depends

from lib.auth import require_roles
from lib.db import db
from lib.notify import notify_role
from models.notifications import BroadcastRequest
from models.payments import PaymentRecord

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_roles("admin"))])


async def _clean(docs: list[dict]) -> list[dict]:
    return [{k: v for k, v in d.items() if k != "_id"} for d in docs]


@router.get("/stats")
async def stats():
    async def count(coll: str, query: dict | None = None) -> int:
        return await db[coll].count_documents(query or {})

    return {
        "farmers": await count("users", {"role": "farmer"}),
        "buyers": await count("users", {"role": "buyer"}),
        "orders": {
            "total": await count("orders"),
            "open": await count("orders", {"status": "open"}),
            "shortage_window": await count("orders", {"status": "shortage_window"}),
            "completed": await count("orders", {"status": "completed"}),
            "cancelled": await count("orders", {"status": "cancelled"}),
            "incomplete": await count("orders", {"status": {"$in": ["open", "shortage_window"]}}),
        },
        "contributions": {
            "total": await count("contributions"),
            "pending": await count("contributions", {"status": "pending"}),
            "approved": await count("contributions", {"status": "approved"}),
            "rejected": await count("contributions", {"status": "rejected"}),
            "accepted": await count("contributions", {"status": "accepted"}),
            "paid": await count("contributions", {"payment_status": "paid"}),
        },
        "payments": {
            "count": await count("payments"),
            "total_amount": 0.0,  # filled below
        },
    }


@router.get("/stats/full")
async def stats_full():
    pipeline = [{"$group": {"_id": None, "total": {"$sum": "$amount"}}}]
    result = await db.payments.aggregate(pipeline).to_list(1)
    base = await stats()
    base["payments"]["total_amount"] = round(result[0]["total"], 2) if result else 0.0
    return base


@router.get("/users")
async def list_users(role: str | None = None, user: dict = Depends(require_roles("admin"))):
    query = {"role": role} if role else {}
    docs = await db.users.find(query, {"password_hash": 0, "otp_code": 0}).sort("created_at", -1).to_list(500)
    return await _clean(docs)


@router.get("/orders")
async def list_all_orders(user: dict = Depends(require_roles("admin"))):
    docs = await db.orders.find().sort("created_at", -1).to_list(500)
    out = []
    for d in docs:
        d.pop("_id", None)
        d["remaining_kg"] = max(0.0, d.get("quantity_required_kg", 0) - (d.get("submitted_kg", 0) - d.get("rejected_kg", 0)))
        out.append(d)
    return out


@router.get("/contributions")
async def list_all_contributions(user: dict = Depends(require_roles("admin"))):
    docs = await _clean(await db.contributions.find().sort("created_at", -1).to_list(500))
    farmers = {u["id"]: u for u in await db.users.find({"role": "farmer"}, {"id": 1, "payout": 1, "email": 1}).to_list(2000)}
    orders = {o["id"]: o for o in await db.orders.find({}, {"id": 1, "buyer_payment_status": 1}).to_list(2000)}
    for d in docs:
        f = farmers.get(d["farmer_id"], {})
        d["farmer_email"] = f.get("email", "")
        d["farmer_payout"] = f.get("payout")
        d["buyer_payment_status"] = orders.get(d["order_id"], {}).get("buyer_payment_status", "unpaid")
    return docs


@router.get("/payments", response_model=list[PaymentRecord])
async def list_payments(user: dict = Depends(require_roles("admin"))):
    docs = await db.payments.find().sort("created_at", -1).to_list(500)
    return [PaymentRecord(**{k: v for k, v in d.items() if k != "_id"}) for d in docs]


@router.get("/buyer-payments")
async def list_buyer_payments(user: dict = Depends(require_roles("admin"))):
    return await _clean(await db.buyer_payments.find().sort("created_at", -1).to_list(500))


@router.get("/notifications")
async def all_notifications(user: dict = Depends(require_roles("admin"))):
    docs = await db.notifications.find().sort("created_at", -1).to_list(50)
    return await _clean(docs)


@router.post("/notifications/broadcast")
async def broadcast(input: BroadcastRequest, user: dict = Depends(require_roles("admin"))):
    audiences = ["farmer", "buyer"] if input.audience == "all" else [input.audience[:-1]]  # farmers→farmer
    for role in audiences:
        await notify_role(role, "broadcast", input.title, input.message)
    return {"ok": True, "audience": input.audience, "sent_at": datetime.now(__import__("zoneinfo").ZoneInfo("UTC"))}
