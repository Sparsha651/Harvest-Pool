"""Crop photo uploads — bytes stored in Mongo (Firebase Storage is not available here),
served back through /api/uploads/{image_id} with the correct content type."""

import uuid
from datetime import datetime, timezone

from bson import Binary
from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile

from lib.auth import get_current_user, require_roles
from lib.db import db
from lib.images import MAX_BYTES, sniff_image_type

router = APIRouter(prefix="/uploads", tags=["uploads"])

EXTENSIONS = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


@router.post("/crop-image", status_code=201)
async def upload_crop_image(file: UploadFile, user: dict = Depends(require_roles("farmer"))):
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="The file is empty")
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Image is larger than 5 MB")
    # Type comes from the file's real bytes, not the browser-declared content type.
    content_type = sniff_image_type(data)
    if not content_type:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG or WEBP images are allowed")

    image_id = str(uuid.uuid4())
    await db.crop_images.insert_one({
        "id": image_id,
        "filename": "crop" + EXTENSIONS[content_type],
        "content_type": content_type,
        "data": Binary(data),
        "uploaded_by": user["id"],
        "created_at": datetime.now(timezone.utc),
    })
    return {"id": image_id, "url": f"/api/uploads/{image_id}"}


@router.get("/{image_id}")
async def get_image(image_id: str, user: dict = Depends(get_current_user)):
    doc = await db.crop_images.find_one({"id": image_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Image not found")
    # Object check: uploader, admin, or the buyer whose order received this photo.
    allowed = user["role"] == "admin" or doc.get("uploaded_by") == user["id"]
    if not allowed and user["role"] == "buyer":
        allowed = await db.contributions.find_one({"image_id": image_id, "buyer_id": user["id"]}) is not None
    if not allowed:
        raise HTTPException(status_code=404, detail="Image not found")
    return Response(
        content=bytes(doc["data"]),
        media_type=doc.get("content_type", "image/jpeg"),
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600"},
    )
