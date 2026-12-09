"""Demo auth: bcrypt password hashing + JWT session cookies + role dependencies.

DEMO ONLY: sessions are signed JWTs in an httpOnly cookie. This is not real
secure authentication (no email verification, no OAuth) — clearly labelled in
the UI. Roles: farmer | buyer | admin. Admin is reachable ONLY via the founder
passcode endpoint, never through public signup.
"""

import os
import uuid
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, Request
from passlib.context import CryptContext

from lib.db import db

pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

COOKIE_NAME = "hp_session"
COOKIE_SECURE = os.environ.get("APP_URL", "").startswith("https://")
# Fail closed: no built-in fallback secret, otherwise anyone could forge sessions.
JWT_SECRET = os.environ.get("JWT_SECRET", "")
if len(JWT_SECRET) < 32:
    raise RuntimeError("JWT_SECRET must be set in backend/.env (at least 32 characters)")
JWT_ALGORITHM = "HS256"
SESSION_DAYS = 7


def hash_password(password: str) -> str:
    return pwd_ctx.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return pwd_ctx.verify(password, password_hash)
    except Exception:
        return False


def create_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def set_session_cookie(response, token: str) -> None:
    response.set_cookie(
        COOKIE_NAME,
        token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=SESSION_DAYS * 24 * 3600,
        path="/",
    )


def clear_session_cookie(response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/", secure=COOKIE_SECURE, httponly=True, samesite="lax")


async def get_current_user(request: Request) -> dict:
    """Build the principal server-side from the signed cookie — never from the body."""
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Session expired — sign in again")
    user = await db.users.find_one({"id": payload.get("sub")})
    if not user:
        raise HTTPException(status_code=401, detail="Account no longer exists")
    return user


def require_roles(*roles: str):
    """Role gate (Layer 1). Object/relationship checks happen in the routes."""

    async def dependency(user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Not allowed for your role")
        return user

    return dependency


def user_public(doc: dict) -> dict:
    """Projection allow-list — password hash / OTP never leave the server."""
    return {
        "id": doc.get("id", str(uuid.uuid4())),
        "name": doc.get("name", ""),
        "email": doc.get("email", ""),
        "phone": doc.get("phone", ""),
        "role": doc.get("role", ""),
        "location": doc.get("location", ""),
        "language": doc.get("language", "en"),
        "email_verified": doc.get("email_verified", False),
        "has_payout_details": bool(doc.get("payout")),
        "created_at": doc.get("created_at"),
    }


def generate_otp() -> str:
    return f"{int.from_bytes(os.urandom(3), 'big') % 1000000:06d}"
