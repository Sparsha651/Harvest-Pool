"""Notification helpers — one insert per recipient. Live counts come from the
frontend polling GET /notifications (the Realtime-Database-listener analogue)."""

import uuid
from datetime import datetime, timezone

from lib.db import db


async def notify_user(user_id: str, ntype: str, title: str, message: str, order_id: str | None = None) -> None:
    if not user_id:
        return
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "type": ntype,
        "title": title,
        "message": message,
        "read": False,
        "created_at": datetime.now(timezone.utc),
    }
    if order_id:
        doc["order_id"] = order_id
    await db.notifications.insert_one(doc)


async def notify_role(role: str, ntype: str, title: str, message: str, order_id: str | None = None) -> None:
    async for user in db.users.find({"role": role}, {"id": 1}):
        await notify_user(user["id"], ntype, title, message, order_id)


async def notify_admins(ntype: str, title: str, message: str, order_id: str | None = None) -> None:
    await notify_role("admin", ntype, title, message, order_id)
