"""User/auth models. UserOut is the projection allow-list — never expose password_hash/otp."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field

Role = Literal["farmer", "buyer", "admin"]


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    phone: str = ""
    role: str
    location: str = ""
    language: str = "en"
    email_verified: bool = False
    has_payout_details: bool = False
    created_at: Optional[datetime] = None


class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    phone: str = Field(min_length=6, max_length=20)
    role: Literal["farmer", "buyer"]
    location: str = Field(default="", max_length=120)
    language: str = Field(default="en", max_length=5)
    # Farmer payout details (required for farmers, ignored for buyers)
    account_holder_name: str = Field(default="", max_length=80)
    upi_id: str = Field(default="", max_length=60)
    bank_account_number: str = Field(default="", max_length=20)
    ifsc: str = Field(default="", max_length=11)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class VerifyOtpRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=4, max_length=6)


class ResendOtpRequest(BaseModel):
    email: EmailStr


class AdminLoginRequest(BaseModel):
    passcode: str


class ProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    phone: Optional[str] = Field(default=None, max_length=20)
    location: Optional[str] = Field(default=None, max_length=120)
    language: Optional[str] = Field(default=None, max_length=5)


class SignupResponse(BaseModel):
    user: UserOut
    demo_otp: str


class LoginResponse(BaseModel):
    user: Optional[UserOut] = None
    needs_otp: bool = False
    demo_otp: Optional[str] = None
    message: str = ""


class PayoutDetails(BaseModel):
    account_holder_name: str = Field(min_length=2, max_length=80)
    upi_id: str = Field(min_length=4, max_length=60)
    bank_account_number: str = Field(min_length=9, max_length=18)
    ifsc: str = Field(min_length=11, max_length=11)
