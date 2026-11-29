"""Pydantic Schemas (DTOs) for Auth Service API Requests and Responses."""

from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class RegisterRequest(BaseModel):
    """Payload to register a new RideEat user account."""

    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=32)
    full_name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="customer", description="customer | driver | restaurant | admin")


class LoginRequest(BaseModel):
    """Payload to authenticate with email and password."""

    email: EmailStr
    password: str = Field(..., min_length=1)

    @model_validator(mode="before")
    @classmethod
    def _normalize_legacy_login_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("email") and data.get("identifier"):
                ident = str(data["identifier"]).strip()
                data["email"] = ident if "@" in ident else f"{ident}@rideeat.vn"
            if not data.get("password") and data.get("secret"):
                data["password"] = str(data["secret"])
        return data


class FirebaseLoginRequest(BaseModel):
    """Payload to authenticate via Firebase ID token or OAuth provider profile."""

    id_token: Optional[str] = None
    firebase_uid: Optional[str] = None
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None
    role: str = Field(default="customer")


class VerifyTokenRequest(BaseModel):
    """Payload to verify a JWT or Firebase Bearer token."""

    token: str


class ToggleUserStatusRequest(BaseModel):
    """Admin payload to activate/deactivate a user account or optionally update role."""

    is_active: bool
    role: Optional[str] = None


class UserAccountResponse(BaseModel):
    """Serialized representation of a UserAccount domain entity."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    phone: Optional[str] = None
    full_name: str
    role: str
    is_active: bool
    firebase_uid: Optional[str] = None
    vehicle_type: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class RefreshTokenRequest(BaseModel):
    """Payload to refresh an access token."""

    refresh_token: str = Field(..., min_length=1, description="Valid signed refresh token")


class GoogleOAuthExchangeRequest(BaseModel):
    """Payload for backend OAuth2 code or id_token exchange (Zero frontend secrets)."""

    id_token: Optional[str] = Field(default=None, description="Google Identity ID Token from popup/mobile")
    auth_code: Optional[str] = Field(default=None, description="Google OAuth2 authorization code")
    code: Optional[str] = Field(default=None, description="Alias for auth_code from frontend")
    redirect_uri: Optional[str] = Field(default=None, description="OAuth redirect URI if code flow")
    role: str = Field(default="customer", description="Target role if registering for the first time")

    @model_validator(mode="before")
    @classmethod
    def _sync_code_alias(cls, data: Any) -> Any:
        if isinstance(data, dict) and not data.get("auth_code") and data.get("code"):
            data["auth_code"] = data["code"]
        return data


class AuthTokenResponse(BaseModel):
    """Authentication response returning JWT access token, refresh token and user account details."""

    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in: int = Field(default=86400, description="Token validity in seconds")
    user: UserAccountResponse


class TokenVerificationResponse(BaseModel):
    """Result of token verification."""

    valid: bool
    uid: str
    email: Optional[str] = None
    role: str
    name: Optional[str] = None
    is_active: bool = True


class ForgotPasswordRequest(BaseModel):
    """Payload to request a 6-digit password reset OTP via email."""

    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    """Response after initiating a password reset request."""

    message: str
    delivered_to: Optional[str] = None


class VerifyResetOtpRequest(BaseModel):
    """Payload to verify a 6-digit password reset OTP before showing new password step."""

    email: EmailStr
    otp_code: str = Field(..., min_length=6, max_length=6)


class ResetPasswordRequest(BaseModel):
    """Payload to reset account password using a valid 6-digit email OTP."""

    email: EmailStr
    otp_code: str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=6, max_length=128)
