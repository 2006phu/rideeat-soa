"""Ride ORM Domain Model with Encapsulated Lifecycle State Machine."""

import random
import secrets
from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, String
from sqlalchemy.orm import Mapped, mapped_column

from services.common.db.base import BaseORMModel, TimestampMixin
from services.common.exceptions import (
    BusinessRuleViolationException,
    InvalidStateTransitionException,
)


class RideStatus(str, Enum):
    """Valid lifecycle states for a Ride."""

    SEARCHING = "searching"
    ACCEPTED = "accepted"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


def _generate_otp() -> str:
    return f"{random.randint(1000, 9999)}"


def _generate_share_token() -> str:
    return secrets.token_urlsafe(16)


class Ride(BaseORMModel, TimestampMixin):
    """Domain Entity representing a customer ride booking with encapsulated state transitions."""

    __tablename__ = "rides"

    customer_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    driver_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)

    pickup_address: Mapped[str] = mapped_column(String(255), nullable=False)
    pickup_lat: Mapped[float] = mapped_column(Float, nullable=False)
    pickup_lng: Mapped[float] = mapped_column(Float, nullable=False)

    dropoff_address: Mapped[str] = mapped_column(String(255), nullable=False)
    dropoff_lat: Mapped[float] = mapped_column(Float, nullable=False)
    dropoff_lng: Mapped[float] = mapped_column(Float, nullable=False)

    vehicle_type: Mapped[str] = mapped_column(String(32), nullable=False, default="motorbike")
    distance_km: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    duration_minutes: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)

    estimated_price: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    discount_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    final_price: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default=RideStatus.SEARCHING.value,
        index=True,
    )
    verification_otp: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default=_generate_otp,
    )
    scheduled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    arrived_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    handover_requested: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    handover_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    assignment_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    assignment_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    share_token: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        unique=True,
        index=True,
        default=_generate_share_token,
    )
    cancel_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    current_lat: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    current_lng: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    customer_lat: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    customer_lng: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    promo_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    payment_method: Mapped[str] = mapped_column(String(32), nullable=False, default="wallet")

    # --- Encapsulated Domain State Machine Transitions ---

    def _ensure_scheduled_time_reached(self, action_label: str) -> None:
        """Enforce that scheduled rides cannot arrive or pick up before scheduled_at."""
        if not self.scheduled_at:
            return
        sched = self.scheduled_at if self.scheduled_at.tzinfo else self.scheduled_at.replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        if now < sched:
            remaining_sec = int((sched - now).total_seconds())
            mins, secs = divmod(max(remaining_sec, 1), 60)
            raise BusinessRuleViolationException(
                f"Chưa đến giờ hẹn đón ({sched.strftime('%H:%M %d/%m')}). Còn {mins} phút {secs:02d} giây nữa mới được {action_label}.",
                details={"scheduled_at": sched.isoformat(), "remaining_seconds": remaining_sec},
            )

    def accept(
        self,
        driver_id: str,
        driver_lat: Optional[float] = None,
        driver_lng: Optional[float] = None,
    ) -> None:
        """Transition ride from 'searching' -> 'accepted' or reassign a handover-requested scheduled ride."""
        if not driver_id or not driver_id.strip():
            raise BusinessRuleViolationException("Valid driver_id is required to accept a ride.")
        clean_driver_id = driver_id.strip()
        is_handover_takeover = (
            self.status == RideStatus.ACCEPTED.value
            and self.scheduled_at is not None
            and bool(self.handover_requested)
        )
        if self.status != RideStatus.SEARCHING.value and not is_handover_takeover:
            raise InvalidStateTransitionException(
                entity_name="Ride",
                current_state=self.status,
                target_state=RideStatus.ACCEPTED.value,
            )
        if is_handover_takeover and self.driver_id == clean_driver_id:
            raise BusinessRuleViolationException(
                "Bạn đã xin nhượng chuyến đặt lịch này và đang chờ tài xế khác nhận thay."
            )
        self.driver_id = clean_driver_id
        self.status = RideStatus.ACCEPTED.value
        self.handover_requested = False
        self.handover_reason = None
        if driver_lat is not None and driver_lng is not None:
            self.current_lat = float(driver_lat)
            self.current_lng = float(driver_lng)

    def mark_arrived(self) -> None:
        """Mark driver arrival at pickup point (blocks scheduled rides until scheduled_at)."""
        if self.status != RideStatus.ACCEPTED.value:
            raise InvalidStateTransitionException(
                entity_name="Ride",
                current_state=self.status,
                target_state="arrived",
            )
        if self.handover_requested:
            raise BusinessRuleViolationException(
                "Chuyến đặt lịch đang chờ tài xế khác nhận thay. Vui lòng giữ lại chuyến trước khi báo đã đến nơi."
            )
        self._ensure_scheduled_time_reached("báo đã đến nơi")
        self.arrived_at = datetime.now(timezone.utc)

    def start_ride(self, otp_code: Optional[str] = None) -> None:
        """Transition ride from 'accepted' -> 'in_progress' after checking scheduled time & OTP/QR code."""
        if self.status != RideStatus.ACCEPTED.value:
            raise InvalidStateTransitionException(
                entity_name="Ride",
                current_state=self.status,
                target_state=RideStatus.IN_PROGRESS.value,
            )
        if self.handover_requested:
            raise BusinessRuleViolationException(
                "Chuyến đặt lịch đang chờ tài xế khác nhận thay. Vui lòng giữ lại chuyến trước khi đón khách."
            )
        self._ensure_scheduled_time_reached("đón khách và bắt đầu chuyến")
        if otp_code is not None and otp_code.strip() != "":
            provided = otp_code.strip()
            if provided != self.verification_otp and provided != self.share_token:
                raise BusinessRuleViolationException(
                    "Invalid verification OTP or QR token provided to start ride.",
                    details={"expected_hint": f"Ends with {self.verification_otp[-2:]}"},
                )
        self.status = RideStatus.IN_PROGRESS.value

    def request_driver_handover(self, reason: str = "Tài xế xin nhượng chuyến đặt lịch") -> None:
        """Mark an accepted scheduled ride as awaiting a replacement driver without dropping the customer booking."""
        if self.status != RideStatus.ACCEPTED.value or not self.scheduled_at:
            raise InvalidStateTransitionException(
                entity_name="Ride",
                current_state=self.status,
                target_state="handover_requested",
            )
        self.handover_requested = True
        self.handover_reason = (reason or "Tài xế xin nhượng chuyến đặt lịch").strip()[:255]

    def cancel_driver_handover(self) -> None:
        """Withdraw an active handover request so the current driver keeps the scheduled ride."""
        if self.status != RideStatus.ACCEPTED.value or not self.handover_requested:
            raise BusinessRuleViolationException("Chuyến hiện không ở trạng thái chờ tài xế nhận thay.")
        self.handover_requested = False
        self.handover_reason = None

    def release_driver_for_reassign(self) -> None:
        """Release an assigned driver before pickup so the dispatcher can assign the next driver."""
        if self.status != RideStatus.ACCEPTED.value:
            raise InvalidStateTransitionException(
                entity_name="Ride",
                current_state=self.status,
                target_state=RideStatus.SEARCHING.value,
            )
        self.driver_id = None
        self.status = RideStatus.SEARCHING.value
        self.arrived_at = None
        self.handover_requested = False
        self.handover_reason = None
        self.current_lat = None
        self.current_lng = None
        self.assignment_score = None
        self.assignment_reason = "Tài xế từ chối • Đang chuyển tài xế tối ưu kế tiếp..."

    def update_live_location(self, latitude: float, longitude: float) -> None:
        """Update live GPS coordinates when ride is accepted or in progress."""
        if self.status not in (RideStatus.ACCEPTED.value, RideStatus.IN_PROGRESS.value):
            raise BusinessRuleViolationException(
                f"Cannot update GPS coordinates while ride is in '{self.status}' state."
            )
        self.current_lat = float(latitude)
        self.current_lng = float(longitude)

    def update_customer_location(self, latitude: float, longitude: float) -> None:
        """Update live GPS coordinates of the booking customer."""
        if self.status in (RideStatus.COMPLETED.value, RideStatus.CANCELLED.value):
            raise BusinessRuleViolationException(
                f"Cannot update customer GPS while ride is in '{self.status}' state."
            )
        self.customer_lat = float(latitude)
        self.customer_lng = float(longitude)

    def complete_ride(self) -> None:
        """Transition ride from 'in_progress' -> 'completed'."""
        if self.status != RideStatus.IN_PROGRESS.value:
            raise InvalidStateTransitionException(
                entity_name="Ride",
                current_state=self.status,
                target_state=RideStatus.COMPLETED.value,
            )
        self.status = RideStatus.COMPLETED.value
        self.current_lat = self.dropoff_lat
        self.current_lng = self.dropoff_lng

    def cancel_ride(self, reason: str = "Cancelled by user") -> None:
        """Transition ride from 'searching' or 'accepted' -> 'cancelled'."""
        if self.status not in (RideStatus.SEARCHING.value, RideStatus.ACCEPTED.value):
            raise InvalidStateTransitionException(
                entity_name="Ride",
                current_state=self.status,
                target_state=RideStatus.CANCELLED.value,
            )
        self.status = RideStatus.CANCELLED.value
        self.cancel_reason = (reason or "Cancelled by user").strip()

    def to_estimate_dto(self):
        """Export ride route & pricing to standard RideEstimateDTO contract."""
        from services.common.contracts.dtos import GeoCoordinateDTO, RideEstimateDTO
        from services.common.contracts.enums import VehicleType

        v_type = VehicleType.MOTORBIKE
        if self.vehicle_type in VehicleType._value2member_map_:
            v_type = VehicleType(self.vehicle_type)
        elif self.vehicle_type == "car4":
            v_type = VehicleType.CAR_4
        elif self.vehicle_type == "car7":
            v_type = VehicleType.CAR_7
        elif self.vehicle_type in ("luxury", "luxury_vip", "vip", "limousine"):
            v_type = VehicleType.LUXURY

        return RideEstimateDTO(
            origin=GeoCoordinateDTO(lat=self.pickup_lat, lng=self.pickup_lng, address=self.pickup_address),
            destination=GeoCoordinateDTO(lat=self.dropoff_lat, lng=self.dropoff_lng, address=self.dropoff_address),
            vehicle_type=v_type,
            distance_km=self.distance_km,
            duration_minutes=self.duration_minutes,
            base_fare=self.estimated_price,
            distance_fare=0.0,
            time_fare=0.0,
            surge_multiplier=1.0,
            total_fare=self.final_price or self.estimated_price,
        )


class RideMessage(BaseORMModel, TimestampMixin):
    """Persistent chat message exchanged between customer and driver on a ride."""

    __tablename__ = "ride_messages"

    ride_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    sender_id: Mapped[str] = mapped_column(String(64), nullable=False)
    sender_role: Mapped[str] = mapped_column(String(24), nullable=False, default="CUSTOMER")
    sender_name: Mapped[str] = mapped_column(String(120), nullable=False, default="Người dùng")
    content: Mapped[str] = mapped_column(String(1000), nullable=False)


class VehiclePricingConfig(BaseORMModel, TimestampMixin):
    """Database-backed base pricing configuration per vehicle type editable from Web Admin."""

    __tablename__ = "vehicle_pricing_configs"

    vehicle_type: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(64), nullable=False)
    base_fare: Mapped[float] = mapped_column(Float, nullable=False)
    per_km_rate: Mapped[float] = mapped_column(Float, nullable=False)
    per_minute_rate: Mapped[float] = mapped_column(Float, nullable=False)
    min_fare: Mapped[float] = mapped_column(Float, nullable=False, default=12000.0)
    max_surge_multiplier: Mapped[float] = mapped_column(Float, nullable=False, default=2.5)
    updated_by: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
