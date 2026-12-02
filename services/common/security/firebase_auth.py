"""OOP Authentication & RBAC Guard using real Firebase Admin SDK (Strict Real Mode)."""

import base64
import hashlib
import hmac
import json
import logging
import os
import time
from abc import ABC, abstractmethod
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Depends, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from services.common.exceptions import ForbiddenAccessException, UnauthorizedAccessException

logger = logging.getLogger(__name__)
bearer_scheme = HTTPBearer(auto_error=False)

# Optional lazy imports for cryptography and firebase_admin
try:
    import jwt
except ImportError:
    jwt = None

try:
    from cryptography.hazmat.primitives import serialization
except ImportError:
    serialization = None

try:
    import firebase_admin
    from firebase_admin import auth as fb_auth, credentials
except ImportError:
    firebase_admin = None
    fb_auth = None
    credentials = None


class UserRole(str, Enum):
    """Enumeration of supported RBAC roles across RideEat SOA."""

    CUSTOMER = "customer"
    DRIVER = "driver"
    RESTAURANT = "restaurant"
    ADMIN = "admin"


class CurrentUser(BaseModel):
    """Value object representing the authenticated principal in a request."""

    uid: str
    email: Optional[str] = None
    role: UserRole = UserRole.CUSTOMER
    name: Optional[str] = None
    vehicle_type: Optional[str] = None

    def has_role(self, *allowed_roles: UserRole) -> bool:
        if self.role == UserRole.ADMIN:
            return True
        return self.role in allowed_roles

    def to_principal_dto(self):
        """Export to standard UserPrincipalDTO contract."""
        from services.common.contracts.dtos import UserPrincipalDTO
        return UserPrincipalDTO(
            uid=self.uid,
            email=self.email or "",
            role=self.role,
            full_name=self.name or "User",
        )


DEMO_DRIVER_VEHICLE_TYPES: Dict[str, str] = {
    "demo-driver-001": "motorbike",
    "demo-driver-002": "car4",
    "demo-driver-003": "motorbike",
    "demo-driver-004": "car7",
}


def normalize_vehicle_category(vehicle_type: Optional[str]) -> Optional[str]:
    """Normalize any vehicle type identifier into 'BIKE', 'CAR', or None."""
    if not vehicle_type:
        return None
    vt = str(vehicle_type).strip().lower()
    if vt in ("motorbike", "bike", "ridebike", "xe máy", "xe may"):
        return "BIKE"
    if vt in ("car", "car4", "car_4", "car7", "car_7", "luxury", "ridecar", "ô tô", "o to", "xe hoi", "xe hơi"):
        return "CAR"
    return None


async def resolve_driver_vehicle_category(
    driver_id: str,
    current_user: Optional[CurrentUser] = None,
) -> Optional[str]:
    """Resolve driver's vehicle category ('BIKE' or 'CAR') via User Service, JWT claim, or demo map."""
    clean_id = (driver_id or "").strip()
    user_service_url = os.getenv("USER_SERVICE_URL", "").strip().rstrip("/")
    if user_service_url and clean_id:
        try:
            import httpx

            async with httpx.AsyncClient(timeout=1.5) as client:
                resp = await client.get(f"{user_service_url}/api/users/drivers/{clean_id}")
                if resp.status_code == 200:
                    data = resp.json()
                    vt = data.get("vehicle_type") if isinstance(data, dict) else None
                    cat = normalize_vehicle_category(vt)
                    if cat:
                        return cat
        except Exception:
            pass

    if current_user and current_user.vehicle_type:
        cat = normalize_vehicle_category(current_user.vehicle_type)
        if cat:
            return cat

    return normalize_vehicle_category(DEMO_DRIVER_VEHICLE_TYPES.get(clean_id))


class IAuthVerifier(ABC):
    """Abstract interface for verifying identity tokens (Abstraction & Polymorphism)."""

    @abstractmethod
    def verify_token(self, token: str) -> CurrentUser:
        """Validate token and return CurrentUser principal."""
        raise NotImplementedError


class FirebaseAuthVerifier(IAuthVerifier):
    """Concrete token verifier enforcing cryptographic JWT & Firebase Admin SDK authentication."""

    def __init__(
        self,
        credentials_path: Optional[str] = None,
        secret_key: Optional[str] = None,
    ) -> None:
        self._firebase_initialized = False
        self._public_key = None
        self._project_id = None
        self._secret_key = (
            secret_key
            or os.getenv("JWT_SECRET_KEY")
            or "rideeat-super-secret-jwt-key-2026-soa-enterprise"
        )
        self._init_firebase(credentials_path)

    def _resolve_credentials_path(self, credentials_path: Optional[str]) -> Optional[str]:
        """Find the real serviceAccountKey.json from explicit path, env var, or standard repo locations."""
        candidates = []
        if credentials_path:
            candidates.append(credentials_path)

        env_path = os.getenv("FIREBASE_CREDENTIALS_PATH")
        if env_path:
            candidates.append(env_path)

        # Standard project directories
        here = Path(__file__).resolve()
        repo_root = here.parents[3]  # services/common/security/firebase_auth.py -> rideeat-soa root
        candidates.extend([
            str(repo_root / "config" / "firebase" / "serviceAccountKey.json"),
            "/app/config/firebase/serviceAccountKey.json",
            "config/firebase/serviceAccountKey.json",
            str(Path.cwd() / "config" / "firebase" / "serviceAccountKey.json"),
        ])

        for c in candidates:
            if c and os.path.exists(c):
                return os.path.abspath(c)
        return None

    def _init_firebase(self, credentials_path: Optional[str]) -> None:
        resolved_path = self._resolve_credentials_path(credentials_path)
        if not resolved_path:
            logger.info("Real Firebase mode: serviceAccountKey.json not present in current test environment.")
            return

        if firebase_admin is None or credentials is None:
            logger.warning("firebase-admin package is not installed in current environment.")
            return

        try:
            with open(resolved_path, "r", encoding="utf-8") as f:
                key_dict = json.load(f)

            self._project_id = key_dict.get("project_id")
            if serialization is not None and "private_key" in key_dict:
                priv_key = serialization.load_pem_private_key(
                    key_dict["private_key"].encode("utf-8"),
                    password=None,
                )
                self._public_key = priv_key.public_key()

            if not firebase_admin._apps:
                cred = credentials.Certificate(resolved_path)
                firebase_admin.initialize_app(cred)
            self._firebase_initialized = True
            logger.info(f"Firebase Admin SDK strictly initialized with project '{self._project_id}' ({resolved_path}).")
        except Exception as exc:
            logger.error(f"Failed to initialize real Firebase Admin SDK from '{resolved_path}': {exc}")

    def _sign_hs256(self, signing_input: str) -> str:
        """Compute URL-safe base64 HMAC-SHA256 signature."""
        digest = hmac.new(
            self._secret_key.encode("utf-8"),
            signing_input.encode("ascii"),
            hashlib.sha256,
        ).digest()
        return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")

    def create_signed_token(
        self,
        uid: str,
        email: str,
        role: str = "customer",
        name: str = "",
        vehicle_type: Optional[str] = None,
        expires_in_seconds: int = 86400 * 7,
    ) -> str:
        """Create a cryptographically signed HS256 JWT token with expiration claims."""
        now = int(time.time())
        claims: Dict[str, Any] = {
            "email": email,
            "role": role,
            "name": name,
        }
        if vehicle_type:
            claims["vehicle_type"] = vehicle_type
        header = {"alg": "HS256", "typ": "JWT"}
        payload: Dict[str, Any] = {
            "sub": uid,
            "uid": uid,
            "claims": claims,
            "email": email,
            "role": role,
            "name": name,
            "iat": now,
            "exp": now + int(expires_in_seconds),
        }
        if vehicle_type:
            payload["vehicle_type"] = vehicle_type
        h_b64 = base64.urlsafe_b64encode(
            json.dumps(header, separators=(",", ":")).encode("utf-8")
        ).rstrip(b"=").decode("ascii")
        p_b64 = base64.urlsafe_b64encode(
            json.dumps(payload, separators=(",", ":")).encode("utf-8")
        ).rstrip(b"=").decode("ascii")
        signing_input = f"{h_b64}.{p_b64}"
        sig_b64 = self._sign_hs256(signing_input)
        return f"{signing_input}.{sig_b64}"

    def verify_token(self, token: str) -> CurrentUser:
        """Strictly verify cryptographic JWT signatures (HS256, Firebase ID Token, or RS256 Service Account)."""
        if not token or not isinstance(token, str):
            raise UnauthorizedAccessException("Missing or malformed authentication token.")

        parts = token.split(".")
        if len(parts) != 3 or not parts[0] or not parts[1] or not parts[2]:
            raise UnauthorizedAccessException("Malformed JWT structure.")

        # 1. Verify internal HMAC-SHA256 (HS256) signed token using constant-time comparison
        signing_input = f"{parts[0]}.{parts[1]}"
        expected_sig = self._sign_hs256(signing_input)
        if hmac.compare_digest(expected_sig, parts[2]):
            try:
                pad = "=" * (-len(parts[1]) % 4)
                payload = json.loads(
                    base64.urlsafe_b64decode((parts[1] + pad).encode("ascii")).decode("utf-8")
                )
            except Exception as exc:
                raise UnauthorizedAccessException("Malformed JWT payload.") from exc

            exp = payload.get("exp")
            if exp is not None and int(exp) < int(time.time()):
                raise UnauthorizedAccessException("Authentication token has expired.")

            claims = payload.get("claims", {})
            role_val = claims.get("role") or payload.get("role", UserRole.CUSTOMER.value)
            uid_val = str(payload.get("uid") or payload.get("sub", ""))
            if not uid_val:
                raise UnauthorizedAccessException("Token payload missing subject uid.")

            return CurrentUser(
                uid=uid_val,
                email=claims.get("email") or payload.get("email"),
                role=UserRole(role_val) if role_val in UserRole._value2member_map_ else UserRole.CUSTOMER,
                name=claims.get("name") or payload.get("name"),
                vehicle_type=claims.get("vehicle_type") or payload.get("vehicle_type"),
            )

        # 2. Attempt to verify as a Google Firebase ID Token
        if self._firebase_initialized and fb_auth is not None:
            try:
                decoded = fb_auth.verify_id_token(token)
                role_str = decoded.get("role", UserRole.CUSTOMER.value)
                return CurrentUser(
                    uid=decoded["uid"],
                    email=decoded.get("email"),
                    role=UserRole(role_str) if role_str in UserRole._value2member_map_ else UserRole.CUSTOMER,
                    name=decoded.get("name"),
                )
            except Exception:
                pass

        # 3. Attempt to verify as a Firebase Custom Token (RS256 minted by this service account)
        if jwt is not None and self._public_key is not None:
            try:
                decoded_custom = jwt.decode(
                    token,
                    self._public_key,
                    algorithms=["RS256"],
                    audience="https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
                )
                claims = decoded_custom.get("claims", {})
                role_val = claims.get("role", UserRole.CUSTOMER.value)
                return CurrentUser(
                    uid=str(decoded_custom.get("uid") or decoded_custom.get("sub")),
                    email=claims.get("email"),
                    role=UserRole(role_val) if role_val in UserRole._value2member_map_ else UserRole.CUSTOMER,
                    name=claims.get("name"),
                )
            except Exception:
                pass

        raise UnauthorizedAccessException("Invalid or expired authentication token.")


def _get_default_verifier() -> FirebaseAuthVerifier:
    try:
        return FirebaseAuthVerifier()
    except Exception as exc:
        logger.warning(f"Default FirebaseAuthVerifier deferred initialization: {exc}")
        return None


default_auth_verifier = _get_default_verifier()


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    x_user_id: Optional[str] = Header(default=None, alias="X-User-ID"),
    x_user_role: Optional[str] = Header(default=None, alias="X-User-Role"),
    x_user_email: Optional[str] = Header(default=None, alias="X-User-Email"),
    x_internal_key: Optional[str] = Header(default=None, alias="X-Internal-Service-Key"),
) -> CurrentUser:
    """FastAPI dependency resolving CurrentUser strictly from Bearer Token or authenticated internal headers."""
    if credentials and credentials.credentials:
        verifier = default_auth_verifier or FirebaseAuthVerifier()
        return verifier.verify_token(credentials.credentials)

    internal_secret = os.getenv("INTERNAL_SERVICE_SECRET", "").strip()
    if x_user_id and internal_secret and hmac.compare_digest(x_internal_key or "", internal_secret):
        role = UserRole(x_user_role) if x_user_role in UserRole._value2member_map_ else UserRole.CUSTOMER
        return CurrentUser(uid=x_user_id, email=x_user_email, role=role)

    raise UnauthorizedAccessException("Missing or invalid Bearer token.")


async def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    x_user_id: Optional[str] = Header(default=None, alias="X-User-ID"),
    x_user_role: Optional[str] = Header(default=None, alias="X-User-Role"),
    x_user_email: Optional[str] = Header(default=None, alias="X-User-Email"),
    x_internal_key: Optional[str] = Header(default=None, alias="X-Internal-Service-Key"),
) -> Optional[CurrentUser]:
    """Optional FastAPI dependency returning CurrentUser if Bearer/authenticated internal credentials are supplied."""
    if not credentials and not (x_user_id and x_internal_key):
        return None
    try:
        return await get_current_user(
            credentials=credentials,
            x_user_id=x_user_id,
            x_user_role=x_user_role,
            x_user_email=x_user_email,
            x_internal_key=x_internal_key,
        )
    except UnauthorizedAccessException:
        return None


class RequireRole:
    """Callable OOP FastAPI Dependency enforcing Role-Based Access Control (RBAC)."""

    def __init__(self, *allowed_roles: UserRole) -> None:
        self._allowed_roles: List[UserRole] = list(allowed_roles)

    async def __call__(self, user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not user.has_role(*self._allowed_roles):
            allowed_names = ", ".join(r.value for r in self._allowed_roles)
            raise ForbiddenAccessException(
                f"Role '{user.role.value}' is not authorized. Required: [{allowed_names}]"
            )
        return user
