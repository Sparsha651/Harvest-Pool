"""Demo auth routes under /api/auth — signup, verify-otp, login, logout, me, admin-login."""

import hmac
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from lib.auth import (
    clear_session_cookie,
    create_token,
    generate_otp,
    get_current_user,
    hash_password,
    set_session_cookie,
    user_public,
    verify_password,
)
from lib.db import db
from lib.ratelimit import rate_limit
from models.users import (
    AdminLoginRequest,
    LoginRequest,
    LoginResponse,
    ProfileUpdate,
    ResendOtpRequest,
    SignupRequest,
    SignupResponse,
    VerifyOtpRequest,
    PayoutDetails,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])
OTP_TTL_MINUTES = 15


def _now() -> datetime:
    return datetime.now(timezone.utc)


@router.post("/signup", response_model=SignupResponse, status_code=201, dependencies=[Depends(rate_limit("signup", 10, 600))])
async def signup(input: SignupRequest, response: Response):
    email = input.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    payout = None
    if input.role == "farmer":
        upi = input.upi_id.strip()
        acct = input.bank_account_number.strip()
        ifsc = input.ifsc.strip().upper()
        holder = input.account_holder_name.strip() or input.name.strip()
        if not re.fullmatch(r"[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}", upi):
            raise HTTPException(status_code=400, detail="Enter a valid UPI ID, e.g. name@okaxis")
        if not re.fullmatch(r"\d{9,18}", acct):
            raise HTTPException(status_code=400, detail="Bank account number must be 9–18 digits")
        if not re.fullmatch(r"[A-Z]{4}0[A-Z0-9]{6}", ifsc):
            raise HTTPException(status_code=400, detail="Enter a valid 11-character IFSC code, e.g. SBIN0001234")
        payout = {"account_holder_name": holder, "upi_id": upi, "bank_account_number": acct, "ifsc": ifsc}

    # Demo OTP: in production this is emailed/SMSed — here it is returned to the UI
    # and clearly labelled demo-only.
    code = generate_otp()
    user = {
        "id": str(uuid.uuid4()),
        "name": input.name.strip(),
        "email": email,
        "phone": input.phone.strip(),
        "role": input.role,
        "location": input.location.strip(),
        "language": input.language or "en",
        "password_hash": hash_password(input.password),
        "email_verified": False,
        "otp_code": code,
        "otp_expires_at": _now() + timedelta(minutes=OTP_TTL_MINUTES),
        "payout": payout,
        "created_at": _now(),
    }
    if input.role == "admin":
        raise HTTPException(status_code=403, detail="Admin accounts cannot be created via public signup")
    await db.users.insert_one(user)
    return SignupResponse(user=UserOut(**user_public(user)), demo_otp=code)


@router.post("/verify-otp", response_model=UserOut, dependencies=[Depends(rate_limit("verify-otp", 10, 600))])
async def verify_otp(input: VerifyOtpRequest, response: Response):
    user = await db.users.find_one({"email": input.email.lower()})
    if not user:
        raise HTTPException(status_code=404, detail="No account found for this email")
    if user.get("email_verified"):
        set_session_cookie(response, create_token(user["id"]))
        return UserOut(**user_public(user))
    expires_at = user.get("otp_expires_at")
    if expires_at and expires_at.replace(tzinfo=timezone.utc) < _now():
        raise HTTPException(status_code=400, detail="This code has expired — tap Resend")
    if not user.get("otp_code") or user["otp_code"] != input.code.strip():
        raise HTTPException(status_code=400, detail="Incorrect code — check and try again")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"email_verified": True}, "$unset": {"otp_code": "", "otp_expires_at": ""}},
    )
    user["email_verified"] = True
    set_session_cookie(response, create_token(user["id"]))
    return UserOut(**user_public(user))


@router.post("/resend-otp", response_model=LoginResponse, dependencies=[Depends(rate_limit("resend-otp", 5, 600))])
async def resend_otp(input: ResendOtpRequest):
    user = await db.users.find_one({"email": input.email.lower()})
    if not user or user.get("email_verified"):
        return LoginResponse(message="Nothing to resend")
    code = generate_otp()
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"otp_code": code, "otp_expires_at": _now() + timedelta(minutes=OTP_TTL_MINUTES)}},
    )
    return LoginResponse(needs_otp=True, demo_otp=code, message="A fresh demo code was generated")


@router.post("/login", response_model=LoginResponse, dependencies=[Depends(rate_limit("login", 10, 300))])
async def login(input: LoginRequest, response: Response):
    user = await db.users.find_one({"email": input.email.lower()})
    if not user or not verify_password(input.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    if not user.get("email_verified"):
        code = generate_otp()
        await db.users.update_one(
            {"id": user["id"]},
            {"$set": {"otp_code": code, "otp_expires_at": _now() + timedelta(minutes=OTP_TTL_MINUTES)}},
        )
        return LoginResponse(needs_otp=True, demo_otp=code, message="Verify your account to continue")
    set_session_cookie(response, create_token(user["id"]))
    return LoginResponse(user=UserOut(**user_public(user)))


@router.post("/logout")
async def logout(response: Response):
    clear_session_cookie(response)
    return {"ok": True}


@router.get("/me", response_model=Optional[UserOut])
async def me(request: Request):
    """Who am I — 200 with null when signed out (anonymous is a normal state, not an error)."""
    try:
        user = await get_current_user(request)
    except HTTPException:
        return None
    return UserOut(**user_public(user))


@router.patch("/me", response_model=UserOut)
async def update_me(input: ProfileUpdate, user: dict = Depends(get_current_user)):
    changes = {k: v for k, v in input.model_dump().items() if v is not None}
    if changes:
        await db.users.update_one({"id": user["id"]}, {"$set": changes})
        user = await db.users.find_one({"id": user["id"]})
    return UserOut(**user_public(user))


def validate_payout(upi: str, acct: str, ifsc: str) -> None:
    if not re.fullmatch(r"[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}", upi):
        raise HTTPException(status_code=400, detail="Enter a valid UPI ID, e.g. name@okaxis")
    if not re.fullmatch(r"\d{9,18}", acct):
        raise HTTPException(status_code=400, detail="Bank account number must be 9–18 digits")
    if not re.fullmatch(r"[A-Z]{4}0[A-Z0-9]{6}", ifsc):
        raise HTTPException(status_code=400, detail="Enter a valid 11-character IFSC code, e.g. SBIN0001234")


@router.get("/me/payout", response_model=Optional[PayoutDetails])
async def get_my_payout(user: dict = Depends(get_current_user)):
    return user.get("payout")


@router.put("/me/payout", response_model=PayoutDetails)
async def set_my_payout(input: PayoutDetails, user: dict = Depends(get_current_user)):
    if user["role"] != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers have payout details")
    payout = {"account_holder_name": input.account_holder_name.strip(), "upi_id": input.upi_id.strip(),
              "bank_account_number": input.bank_account_number.strip(), "ifsc": input.ifsc.strip().upper()}
    validate_payout(payout["upi_id"], payout["bank_account_number"], payout["ifsc"])
    # Bank details changed -> the cached RazorpayX fund account is no longer valid.
    await db.users.update_one({"id": user["id"]}, {"$set": {"payout": payout}, "$unset": {"rzp_fund_account_id": ""}})
    return payout


@router.post("/admin-login", response_model=LoginResponse, dependencies=[Depends(rate_limit("admin-login", 5, 900))])
async def admin_login(input: AdminLoginRequest, response: Response):
    """Founder entry point. The passcode lives server-side in .env — never in the UI."""
    expected = os.environ.get("ADMIN_PASSCODE", "")
    if not expected or not hmac.compare_digest(input.passcode.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Incorrect passcode")
    admin = await db.users.find_one({"role": "admin"})
    if not admin:
        admin = {
            "id": str(uuid.uuid4()),
            "name": "Founder (Admin)",
            "email": "admin@harvestpool.in",
            "phone": "0000000000",
            "role": "admin",
            "location": "HQ",
            "language": "en",
            "password_hash": hash_password(uuid.uuid4().hex),
            "email_verified": True,
            "created_at": _now(),
        }
        await db.users.insert_one(admin)
    set_session_cookie(response, create_token(admin["id"]))
    return LoginResponse(user=UserOut(**user_public(admin)))
