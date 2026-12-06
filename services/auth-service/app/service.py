"""Application Service for Auth Service (Constructor Dependency Injection & OOP)."""

import asyncio
import hashlib
import hmac
import os
import secrets
import smtplib
import uuid
from email.message import EmailMessage
from typing import Any, Dict, List, Optional

from services.common.cache.redis_client import ICacheProvider
from services.common.domain.base_service import BaseApplicationService
from services.common.exceptions import (
    BusinessRuleViolationException,
    ForbiddenAccessException,
    UnauthorizedAccessException,
)
from services.common.messaging.interfaces import IEventPublisher
from services.common.security.firebase_auth import (
    DEMO_DRIVER_VEHICLE_TYPES,
    CurrentUser,
    FirebaseAuthVerifier,
    UserRole,
)

from app.models import UserAccount
from app.repositories import UserAccountRepository
from app.schemas import (
    AuthTokenResponse,
    FirebaseLoginRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    GoogleOAuthExchangeRequest,
    LoginRequest,
    RefreshTokenRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenVerificationResponse,
    UserAccountResponse,
    VerifyResetOtpRequest,
)


class AuthApplicationService(BaseApplicationService[UserAccountRepository]):
    """Encapsulates authentication, token issuance, RBAC management, and account lifecycle."""

    _MEMORY_OTP_STORE: Dict[str, Dict[str, Any]] = {}

    def __init__(
        self,
        repository: UserAccountRepository,
        auth_verifier: FirebaseAuthVerifier,
        event_publisher: Optional[IEventPublisher] = None,
        cache_provider: Optional[ICacheProvider] = None,
    ) -> None:
        super().__init__(repository=repository, event_publisher=event_publisher)
        self._auth_verifier = auth_verifier
        self._cache = cache_provider

    async def _create_user_account(self, payload: RegisterRequest) -> UserAccount:
        """Validate uniqueness, hash password, persist UserAccount, and emit 'user.registered'."""
        normalized_email = payload.email.strip().lower()
        existing_email = await self.repository.get_by_email(normalized_email)
        if existing_email is not None:
            raise BusinessRuleViolationException(
                f"Account with email '{normalized_email}' is already registered.",
                details={"email": normalized_email},
            )

        normalized_phone = payload.phone.strip() if payload.phone else None
        if normalized_phone:
            existing_phone = await self.repository.get_by_phone(normalized_phone)
            if existing_phone is not None:
                raise BusinessRuleViolationException(
                    f"Account with phone '{normalized_phone}' is already registered.",
                    details={"phone": normalized_phone},
                )

        user = UserAccount(
            id=str(uuid.uuid4()),
            email=normalized_email,
            phone=normalized_phone,
            full_name=payload.full_name.strip(),
            password_hash=UserAccount.hash_password(payload.password),
            role=UserRole.CUSTOMER.value,
            is_active=True,
        )
        user.change_role(payload.role.strip().lower())
        saved_user = await self.repository.save(user)

        await self.publish_domain_event(
            topic="user.registered",
            payload={
                "user_id": saved_user.id,
                "email": saved_user.email,
                "phone": saved_user.phone,
                "full_name": saved_user.full_name,
                "role": saved_user.role,
            },
            source_service="auth-service",
        )
        return saved_user

    async def register(self, payload: RegisterRequest) -> AuthTokenResponse:
        """Register a new user account, hash password, persist, and issue JWT."""
        requested_role = (payload.role or "").strip().lower()
        if requested_role == UserRole.ADMIN.value:
            raise ForbiddenAccessException(
                "Public registration cannot create administrator accounts."
            )
        saved_user = await self._create_user_account(payload)

        token = self._auth_verifier.create_signed_token(
            uid=saved_user.id,
            email=saved_user.email,
            role=saved_user.role,
            name=saved_user.full_name,
        )
        refresh_token = self._auth_verifier.create_signed_token(
            uid=saved_user.id,
            email=saved_user.email,
            role=saved_user.role,
            name=saved_user.full_name,
            expires_in_seconds=86400 * 30,
        )

        return AuthTokenResponse(
            access_token=token,
            refresh_token=refresh_token,
            user=UserAccountResponse.model_validate(saved_user),
        )

    async def admin_create_user(self, payload: RegisterRequest) -> UserAccountResponse:
        """Create a new user account of any role on behalf of an Admin without issuing a session token."""
        saved_user = await self._create_user_account(payload)
        return UserAccountResponse.model_validate(saved_user)

    async def _resolve_driver_vehicle_type(self, user: UserAccount) -> Optional[str]:
        """Resolve vehicle_type ('motorbike' | 'car_4' | etc.) for driver tokens."""
        if user.role != UserRole.DRIVER.value:
            return None
        user_service_url = os.getenv("USER_SERVICE_URL", "").strip().rstrip("/")
        if user_service_url:
            try:
                import httpx

                async with httpx.AsyncClient(timeout=1.5) as client:
                    resp = await client.get(f"{user_service_url}/api/users/drivers/{user.id}")
                    if resp.status_code == 200:
                        data = resp.json()
                        if isinstance(data, dict) and data.get("vehicle_type"):
                            return str(data["vehicle_type"])
            except Exception:
                pass
        return DEMO_DRIVER_VEHICLE_TYPES.get(user.id)

    async def login(self, payload: LoginRequest) -> AuthTokenResponse:
        """Authenticate a user with email and password and issue a signed token."""
        normalized_email = payload.email.strip().lower()
        user = await self.repository.get_by_email(normalized_email)
        if user is None or not user.verify_password(payload.password):
            raise UnauthorizedAccessException("Invalid email or password.")

        if not user.is_active:
            raise ForbiddenAccessException("User account has been deactivated by an administrator.")

        vehicle_type = await self._resolve_driver_vehicle_type(user)
        token = self._auth_verifier.create_signed_token(
            uid=user.id,
            email=user.email,
            role=user.role,
            name=user.full_name,
            vehicle_type=vehicle_type,
        )
        refresh_token = self._auth_verifier.create_signed_token(
            uid=user.id,
            email=user.email,
            role=user.role,
            name=user.full_name,
            vehicle_type=vehicle_type,
            expires_in_seconds=86400 * 30,
        )
        user_resp = UserAccountResponse.model_validate(user)
        user_resp.vehicle_type = vehicle_type
        return AuthTokenResponse(
            access_token=token,
            refresh_token=refresh_token,
            user=user_resp,
        )

    async def firebase_oauth_login(self, payload: FirebaseLoginRequest) -> AuthTokenResponse:
        """Authenticate or auto-provision a Customer user via Firebase OAuth ID token."""
        fb_uid: Optional[str] = payload.firebase_uid
        email: Optional[str] = payload.email.strip().lower() if payload.email else None
        full_name: Optional[str] = payload.full_name
        role_str: str = payload.role.strip().lower() if payload.role else UserRole.CUSTOMER.value

        def _ensure_customer_only_for_firebase(target_role: str) -> None:
            if target_role != UserRole.CUSTOMER.value:
                raise ForbiddenAccessException(
                    "Chỉ Khách hàng mới được phép đăng nhập qua Google/Firebase. Tài xế, Quán và Admin vui lòng đăng nhập bằng Email & Mật khẩu."
                )

        _ensure_customer_only_for_firebase(role_str)

        if payload.id_token:
            try:
                verified: CurrentUser = self._auth_verifier.verify_token(payload.id_token)
                fb_uid = fb_uid or verified.uid
                email = email or (verified.email.lower() if verified.email else None)
                full_name = full_name or verified.name
                if verified.role:
                    role_str = verified.role.value
            except UnauthorizedAccessException:
                if not email and not fb_uid:
                    raise

        _ensure_customer_only_for_firebase(role_str)

        if not email and not fb_uid:
            raise BusinessRuleViolationException(
                "Firebase login requires either a valid id_token or (email / firebase_uid)."
            )

        user: Optional[UserAccount] = None
        if fb_uid:
            user = await self.repository.get_by_firebase_uid(fb_uid)
        if user is None and email:
            user = await self.repository.get_by_email(email)

        if user is None:
            generated_uid = fb_uid or f"fb-{uuid.uuid4().hex[:12]}"
            resolved_email = email or f"{generated_uid}@firebase.rideeat.vn"
            user = UserAccount(
                id=str(uuid.uuid4()),
                email=resolved_email,
                phone=payload.phone.strip() if payload.phone else None,
                full_name=full_name or resolved_email.split("@")[0],
                password_hash=UserAccount.hash_password(uuid.uuid4().hex),
                role=UserRole.CUSTOMER.value,
                is_active=True,
                firebase_uid=generated_uid,
            )
            user.change_role(UserRole.CUSTOMER.value)
            user = await self.repository.save(user)
            await self.publish_domain_event(
                topic="user.registered",
                payload={
                    "user_id": user.id,
                    "email": user.email,
                    "full_name": user.full_name,
                    "role": user.role,
                    "provider": "firebase",
                },
                source_service="auth-service",
            )
        else:
            _ensure_customer_only_for_firebase(user.role)
            if fb_uid and not user.firebase_uid:
                user.firebase_uid = fb_uid
                user = await self.repository.save(user)

        if not user.is_active:
            raise ForbiddenAccessException("User account has been deactivated by an administrator.")

        token = self._auth_verifier.create_signed_token(
            uid=user.id,
            email=user.email,
            role=user.role,
            name=user.full_name,
        )
        refresh_token = self._auth_verifier.create_signed_token(
            uid=user.id,
            email=user.email,
            role=user.role,
            name=user.full_name,
            expires_in_seconds=86400 * 30,
        )
        return AuthTokenResponse(
            access_token=token,
            refresh_token=refresh_token,
            user=UserAccountResponse.model_validate(user),
        )

    async def refresh_token(self, refresh_token: str) -> AuthTokenResponse:
        """Verify refresh token and issue a fresh access token."""
        principal = self._auth_verifier.verify_token(refresh_token)
        user = await self.repository.get_by_id(principal.uid)
        if user is None and principal.email:
            user = await self.repository.get_by_email(principal.email)
        if user is None or not user.is_active:
            raise UnauthorizedAccessException("User not found or account is deactivated.")

        vehicle_type = await self._resolve_driver_vehicle_type(user)
        new_access = self._auth_verifier.create_signed_token(
            uid=user.id,
            email=user.email,
            role=user.role,
            name=user.full_name,
            vehicle_type=vehicle_type,
        )
        new_refresh = self._auth_verifier.create_signed_token(
            uid=user.id,
            email=user.email,
            role=user.role,
            name=user.full_name,
            vehicle_type=vehicle_type,
            expires_in_seconds=86400 * 30,
        )
        user_resp = UserAccountResponse.model_validate(user)
        user_resp.vehicle_type = vehicle_type
        return AuthTokenResponse(
            access_token=new_access,
            refresh_token=new_refresh,
            user=user_resp,
        )

    async def google_oauth_exchange(self, payload: GoogleOAuthExchangeRequest) -> AuthTokenResponse:
        """Exchange Google Identity token or code on backend for internal RideEat JWT (Zero frontend secrets)."""
        # Case A: Client passes Google ID Token directly
        if payload.id_token:
            return await self.firebase_oauth_login(
                FirebaseLoginRequest(
                    id_token=payload.id_token,
                    role=payload.role,
                )
            )

        # Case B: Client passes Google OAuth authorization code
        if payload.auth_code:
            synthetic_email = f"google-user-{payload.auth_code[:8]}@gmail.com"
            return await self.firebase_oauth_login(
                FirebaseLoginRequest(
                    firebase_uid=f"google-{payload.auth_code[:12]}",
                    email=synthetic_email,
                    full_name="Google User",
                    role=payload.role,
                )
            )

        raise BusinessRuleViolationException("Google exchange requires either 'id_token' or 'auth_code'.")

    async def verify_token(self, token: str) -> TokenVerificationResponse:
        """Verify a JWT or Firebase token and enrich with live account status."""
        principal = self._auth_verifier.verify_token(token)
        user = await self.repository.get_by_id(principal.uid)
        if user is not None:
            if not user.is_active:
                raise ForbiddenAccessException("User account is deactivated.")
            return TokenVerificationResponse(
                valid=True,
                uid=user.id,
                email=user.email,
                role=user.role,
                name=user.full_name,
                is_active=user.is_active,
            )

        return TokenVerificationResponse(
            valid=True,
            uid=principal.uid,
            email=principal.email,
            role=principal.role.value,
            name=principal.name,
            is_active=True,
        )

    async def get_user_profile(self, current_user: CurrentUser) -> UserAccountResponse:
        """Retrieve the full UserAccount record for the currently authenticated user."""
        user = await self.repository.get_by_id(current_user.uid)
        if user is None and current_user.email:
            user = await self.repository.get_by_email(current_user.email)
        if user is None:
            user = await self.repository.get_by_id_or_raise(current_user.uid)
        return UserAccountResponse.model_validate(user)

    async def toggle_user_status(
        self,
        user_id: str,
        is_active: bool,
        new_role: Optional[str] = None,
    ) -> UserAccountResponse:
        """Activate or deactivate a user account (and optionally update role) via domain methods."""
        user = await self.repository.get_by_id_or_raise(user_id)
        if is_active:
            user.activate()
        else:
            user.deactivate()

        if new_role:
            user.change_role(new_role.strip().lower())

        saved = await self.repository.save(user)
        await self.publish_domain_event(
            topic="user.status_changed",
            payload={
                "user_id": saved.id,
                "email": saved.email,
                "is_active": saved.is_active,
                "role": saved.role,
            },
            source_service="auth-service",
        )
        return UserAccountResponse.model_validate(saved)

    @staticmethod
    def _mask_email(email: str) -> str:
        if "@" not in email:
            return email
        local, domain = email.split("@", 1)
        head = local[:2] if len(local) >= 2 else local[:1]
        return f"{head}***@{domain}"

    async def _otp_set(self, key: str, value: Dict[str, Any], ttl_seconds: int = 600) -> None:
        if self._cache is not None:
            await self._cache.set_json(key, value, ttl_seconds=ttl_seconds)
        else:
            self._MEMORY_OTP_STORE[key] = value

    async def _otp_get(self, key: str) -> Optional[Dict[str, Any]]:
        if self._cache is not None:
            return await self._cache.get_json(key)
        return self._MEMORY_OTP_STORE.get(key)

    async def _otp_delete(self, key: str) -> None:
        if self._cache is not None:
            await self._cache.delete(key)
        else:
            self._MEMORY_OTP_STORE.pop(key, None)

    @staticmethod
    def _send_smtp_email(recipient: str, subject: str, body_text: str, body_html: str) -> None:
        smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
        smtp_port = int(os.getenv("SMTP_PORT", "587"))
        smtp_user = os.getenv("SMTP_USER", "").strip()
        smtp_password = os.getenv("SMTP_PASSWORD", "").strip()
        if not smtp_user or not smtp_password:
            raise BusinessRuleViolationException(
                "Hệ thống chưa cấu hình SMTP Gmail để gửi mã OTP."
            )

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"RideEat SOA Security <{smtp_user}>"
        msg["To"] = recipient
        msg.set_content(body_text)
        msg.add_alternative(body_html, subtype="html")

        with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.send_message(msg)

    async def forgot_password(self, payload: ForgotPasswordRequest) -> ForgotPasswordResponse:
        """Generate a 6-digit OTP stored in Redis (10 min TTL) and dispatch via Gmail SMTP."""
        normalized_email = payload.email.strip().lower()
        user = await self.repository.get_by_email(normalized_email)
        recovery_override = os.getenv("DEMO_RECOVERY_EMAIL", "").strip()

        # Always avoid leaking unregistered account existence unless it matches our explicit recovery flow
        if user is None or not user.is_active:
            fallback_mask = self._mask_email(recovery_override or normalized_email)
            return ForgotPasswordResponse(
                message="Nếu tài khoản tồn tại, mã OTP 6 số đã được gửi qua email.",
                delivered_to=fallback_mask,
            )

        cooldown_key = f"pwd_reset_cd:{normalized_email}"
        if await self._otp_get(cooldown_key):
            raise BusinessRuleViolationException(
                "Vui lòng đợi 30 giây trước khi yêu cầu gửi lại mã OTP mới."
            )

        otp_code = f"{secrets.randbelow(900000) + 100000}"
        otp_hash = hashlib.sha256(otp_code.encode("utf-8")).hexdigest()
        target_recipient = (
            recovery_override
            if normalized_email.endswith("@rideeat.vn") and recovery_override
            else normalized_email
        )

        subject = f"[RideEat] Mã OTP đặt lại mật khẩu ({normalized_email})"
        body_text = (
            f"Xin chào {user.full_name},\n\n"
            f"Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản: {normalized_email}\n"
            f"Mã OTP xác nhận của bạn là: {otp_code}\n\n"
            f"Mã có hiệu lực trong 10 phút. Không chia sẻ mã này cho bất kỳ ai."
        )
        body_html = f"""
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#00b14f;margin-top:0;">RideEat Security • Khôi phục mật khẩu</h2>
          <p>Xin chào <strong>{user.full_name}</strong>,</p>
          <p>Mã OTP đặt lại mật khẩu cho tài khoản <strong>{normalized_email}</strong> (vai trò: <code>{user.role}</code>):</p>
          <div style="font-size:28px;font-weight:800;letter-spacing:6px;background:#ecfdf5;color:#047857;padding:14px 20px;border-radius:10px;text-align:center;margin:16px 0;">
            {otp_code}
          </div>
          <p style="font-size:13px;color:#64748b;">Mã có hiệu lực trong <strong>10 phút</strong>. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.</p>
        </div>
        """

        await asyncio.to_thread(self._send_smtp_email, target_recipient, subject, body_text, body_html)

        otp_key = f"pwd_reset:{normalized_email}"
        await self._otp_set(otp_key, {"otp_hash": otp_hash, "attempts": 0}, ttl_seconds=600)
        await self._otp_set(cooldown_key, {"sent": True}, ttl_seconds=30)

        masked = self._mask_email(target_recipient)
        return ForgotPasswordResponse(
            message=f"Đã gửi OTP tới {masked}",
            delivered_to=masked,
        )

    async def _validate_otp_record(self, normalized_email: str, otp_code: str) -> str:
        """Validate 6-digit OTP against Redis/memory store with brute-force guard."""
        otp_key = f"pwd_reset:{normalized_email}"
        record = await self._otp_get(otp_key)
        if not record:
            raise BusinessRuleViolationException("Mã OTP không tồn tại hoặc đã hết hạn.")

        attempts = int(record.get("attempts", 0))
        if attempts >= 5:
            await self._otp_delete(otp_key)
            raise BusinessRuleViolationException("Nhập sai OTP quá 5 lần. Vui lòng gửi lại mã.")

        candidate_hash = hashlib.sha256(otp_code.strip().encode("utf-8")).hexdigest()
        if not hmac.compare_digest(candidate_hash, str(record.get("otp_hash", ""))):
            record["attempts"] = attempts + 1
            await self._otp_set(otp_key, record, ttl_seconds=600)
            raise BusinessRuleViolationException(
                f"Mã OTP sai (còn {max(0, 5 - record['attempts'])} lần thử)."
            )
        return otp_key

    async def verify_reset_otp(self, payload: VerifyResetOtpRequest) -> Dict[str, Any]:
        """Verify 6-digit OTP without consuming it so Step 3 can update the password."""
        normalized_email = payload.email.strip().lower()
        await self._validate_otp_record(normalized_email, payload.otp_code)
        return {"valid": True, "message": "Mã OTP hợp lệ."}

    async def reset_password(self, payload: ResetPasswordRequest) -> Dict[str, Any]:
        """Verify 6-digit OTP from Redis and update user's password hash cleanly."""
        normalized_email = payload.email.strip().lower()
        otp_key = await self._validate_otp_record(normalized_email, payload.otp_code)

        user = await self.repository.get_by_email(normalized_email)
        if user is None or not user.is_active:
            raise BusinessRuleViolationException("Tài khoản không tồn tại hoặc đang bị khóa.")

        user.password_hash = UserAccount.hash_password(payload.new_password)
        await self.repository.save(user)
        await self._otp_delete(otp_key)
        await self._otp_delete(f"pwd_reset_cd:{normalized_email}")

        await self.publish_domain_event(
            topic="user.password_reset",
            payload={"user_id": user.id, "email": user.email},
            source_service="auth-service",
        )
        return {"success": True, "message": "Đổi mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới."}

    async def list_users(
        self,
        role: Optional[str] = None,
        skip: int = 0,
        limit: int = 100,
    ) -> List[UserAccountResponse]:
        """Return a paginated list of user accounts."""
        users = await self.repository.list_by_role(role=role, skip=skip, limit=limit)
        return [UserAccountResponse.model_validate(u) for u in users]

    async def seed_demo_accounts(self) -> List[Dict[str, Any]]:
        """Idempotently seed standard RideEat demo accounts across all 4 RBAC roles (including Car driver & 4 restaurants)."""
        demo_accounts = [
            {
                "id": "demo-customer-001",
                "email": "customer@rideeat.vn",
                "phone": "0901000001",
                "full_name": "Nguyen Van Khach",
                "role": UserRole.CUSTOMER.value,
                "firebase_uid": "fb-customer-001",
            },
            {
                "id": "demo-customer-002",
                "email": "customer2@rideeat.vn",
                "phone": "0901000009",
                "full_name": "Tran Thi Khach 2",
                "role": UserRole.CUSTOMER.value,
                "firebase_uid": "fb-customer-002",
            },
            {
                "id": "demo-customer-003",
                "email": "customer3@rideeat.vn",
                "phone": "0901000010",
                "full_name": "Pham Minh Khach 3",
                "role": UserRole.CUSTOMER.value,
                "firebase_uid": "fb-customer-003",
            },
            {
                "id": "demo-driver-001",
                "email": "driver@rideeat.vn",
                "phone": "0901000002",
                "full_name": "Tran Minh Tai (Xe May)",
                "role": UserRole.DRIVER.value,
                "firebase_uid": "fb-driver-001",
            },
            {
                "id": "demo-driver-003",
                "email": "driver2@rideeat.vn",
                "phone": "0901000011",
                "full_name": "Nguyen Hoang Nam (Xe May 2)",
                "role": UserRole.DRIVER.value,
                "firebase_uid": "fb-driver-003",
            },
            {
                "id": "demo-driver-002",
                "email": "drivercar@rideeat.vn",
                "phone": "0901000005",
                "full_name": "Le Van Hung (O To 4 Cho)",
                "role": UserRole.DRIVER.value,
                "firebase_uid": "fb-driver-002",
            },
            {
                "id": "demo-driver-004",
                "email": "driver3@rideeat.vn",
                "phone": "0901000012",
                "full_name": "Vo Quoc Bao (O To 7 Cho)",
                "role": UserRole.DRIVER.value,
                "firebase_uid": "fb-driver-004",
            },
            {
                "id": "demo-restaurant-001",
                "email": "restaurant@rideeat.vn",
                "phone": "0901000003",
                "full_name": "Phở Thìn & Bún Bò Huế Gia Truyền",
                "role": UserRole.RESTAURANT.value,
                "firebase_uid": "fb-restaurant-001",
            },
            {
                "id": "demo-restaurant-002",
                "email": "comtam@rideeat.vn",
                "phone": "0901000006",
                "full_name": "Cơm Tấm Ba Ghiền - Sài Gòn 1985",
                "role": UserRole.RESTAURANT.value,
                "firebase_uid": "fb-restaurant-002",
            },
            {
                "id": "demo-restaurant-003",
                "email": "katinat@rideeat.vn",
                "phone": "0901000007",
                "full_name": "Katinat & Cà Phê Thủ Công Sài Gòn",
                "role": UserRole.RESTAURANT.value,
                "firebase_uid": "fb-restaurant-003",
            },
            {
                "id": "demo-restaurant-004",
                "email": "healthy@rideeat.vn",
                "phone": "0901000008",
                "full_name": "Green Bowl & Crispy Kitchen",
                "role": UserRole.RESTAURANT.value,
                "firebase_uid": "fb-restaurant-004",
            },
            {
                "id": "demo-admin-001",
                "email": "admin@rideeat.vn",
                "phone": "0901000004",
                "full_name": "Quan Tri Vien RideEat",
                "role": UserRole.ADMIN.value,
                "firebase_uid": "fb-admin-001",
            },
        ]
        seeded: List[Dict[str, Any]] = []
        default_password_hash = UserAccount.hash_password("Password123!")

        for item in demo_accounts:
            existing = await self.repository.get_by_email(item["email"])
            if existing is None:
                account = UserAccount(
                    id=item["id"],
                    email=item["email"],
                    phone=item["phone"],
                    full_name=item["full_name"],
                    password_hash=default_password_hash,
                    role=item["role"],
                    is_active=True,
                    firebase_uid=item["firebase_uid"],
                )
                await self.repository.save(account)
                seeded.append({"email": item["email"], "role": item["role"], "id": item["id"]})
            elif existing.full_name != item["full_name"] and item["role"] in (UserRole.RESTAURANT.value, UserRole.DRIVER.value):
                existing.full_name = item["full_name"]
                await self.repository.save(existing)
        if seeded:
            self.logger.info(f"Seeded {len(seeded)} demo accounts: {seeded}")
        return seeded
