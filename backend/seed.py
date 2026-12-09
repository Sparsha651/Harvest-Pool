"""Seed demo data for Harvest Pool. Run: cd /app/backend && python seed.py

Idempotent — skips anything that already exists. Creates the founder admin, demo
farmer/buyer accounts, and realistic Indian bulk orders.
"""

import asyncio
import uuid
from datetime import datetime, timedelta, timezone

from lib.auth import hash_password
from lib.db import db, ensure_indexes

NOW = datetime.now(timezone.utc)


def days_ahead(n: int) -> str:
    from zoneinfo import ZoneInfo
    import os

    tz = ZoneInfo(os.environ.get("APP_TZ", "Asia/Kolkata"))
    return (datetime.now(tz) + timedelta(days=n)).strftime("%Y-%m-%d")


async def upsert_user(name: str, email: str, password: str, phone: str, role: str, location: str) -> dict:
    existing = await db.users.find_one({"email": email})
    if existing:
        return existing
    doc = {
        "id": str(uuid.uuid4()),
        "name": name,
        "email": email,
        "phone": phone,
        "role": role,
        "location": location,
        "language": "en",
        "password_hash": hash_password(password),
        "email_verified": True,
        "payout": {"account_holder_name": name, "upi_id": email.split("@")[0] + "@okaxis",
                   "bank_account_number": "50100" + phone[-7:], "ifsc": "HDFC0001234"} if role == "farmer" else None,
        "created_at": NOW,
    }
    await db.users.insert_one(doc)
    return doc


ORDERS = [
    ("Sona Masoori Rice", 50000, 32.0, "Grade A - Premium", "Mandi House, New Delhi", 12, "Polished, less than 14% moisture."),
    ("Byadgi Chilli", 15000, 210.0, "Grade A - Premium", "Azadpur APMC, Delhi", 9, "Deep red, sun-dried, stemless."),
    ("Alphonso Mangoes", 8000, 145.0, "Grade B - Standard", "Vashi Market, Navi Mumbai", 6, "Ripening stage 2, no bruising."),
    ("Malabar Black Pepper", 5000, 520.0, "Grade A - Premium", "Kochi Spice Exchange, Kerala", 15, "Bold berries, 550 g/L density."),
    ("Nashik Red Onions", 40000, 18.5, "Grade B - Standard", "Lasalgaon Market, Nashik", 8, "Firm bulbs 45-70 mm, cured."),
    ("Organic Turmeric", 10000, 95.0, "Grade A - Premium", "Erode Turmeric Yard, Tamil Nadu", 20, "Cured fingers, 4%+ curcumin."),
]


async def main() -> None:
    await ensure_indexes()

    await upsert_user("Founder (Admin)", "admin@harvestpool.in", "Admin@123", "9000000000", "admin", "HQ")
    buyer = await upsert_user("Anita Deshmukh", "buyer@demo.in", "Buyer@123", "9812345670", "buyer", "Mumbai, Maharashtra")
    buyer2 = await upsert_user("Ravi Wholesale", "buyer2@demo.in", "Buyer@123", "9812345671", "buyer", "Delhi")
    farmer = await upsert_user("Raju Patil", "farmer@demo.in", "Farmer@123", "9712345670", "farmer", "Nashik, Maharashtra")
    farmer2 = await upsert_user("Lakshmi Reddy", "farmer2@demo.in", "Farmer@123", "9712345671", "farmer", "Kurnool, Andhra Pradesh")

    created = 0
    for crop, qty, price, quality, location, deadline_days, notes in ORDERS:
        code_tail = uuid.uuid4().hex[:6].upper()
        if await db.orders.find_one({"crop": crop}):
            continue
        await db.orders.insert_one({
            "id": str(uuid.uuid4()),
            "order_code": "HP-" + code_tail,
            "buyer_id": buyer["id"] if crop not in ("Byadgi Chilli", "Malabar Black Pepper") else buyer2["id"],
            "buyer_name": buyer["name"] if crop not in ("Byadgi Chilli", "Malabar Black Pepper") else buyer2["name"],
            "buyer_phone": buyer["phone"] if crop not in ("Byadgi Chilli", "Malabar Black Pepper") else buyer2["phone"],
            "crop": crop,
            "quantity_required_kg": float(qty),
            "price_per_kg": price,
            "quality": quality,
            "delivery_location": location,
            "delivery_address": location,
            "deadline": days_ahead(deadline_days),
            "notes": notes,
            "status": "open",
            "submitted_kg": 0.0,
            "approved_kg": 0.0,
            "rejected_kg": 0.0,
            "accepted_kg": 0.0,
            "paid_kg": 0.0,
            "deadline_notified": False,
            "target_notified": False,
            "created_at": NOW - timedelta(days=1),
        })
        created += 1

    print(f"Seed complete: users upserted, {created} order(s) created.")
    print("Demo logins -> admin@harvestpool.in / Admin@123 (or the ADMIN_PASSCODE from backend/.env on /admin-login),")
    print("buyer@demo.in / Buyer@123, farmer@demo.in / Farmer@123")


if __name__ == "__main__":
    asyncio.run(main())
