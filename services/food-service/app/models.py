"""Food Service ORM Domain Models with Encapsulated Business Methods & Order State Machine."""

import json
from enum import Enum
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from services.common.db.base import BaseORMModel, TimestampMixin
from services.common.exceptions import (
    BusinessRuleViolationException,
    InvalidStateTransitionException,
)


class FoodOrderStatus(str, Enum):
    """Valid lifecycle states for a FoodOrder."""

    PENDING = "pending"
    CONFIRMED = "confirmed"
    PREPARING = "preparing"
    DELIVERING = "delivering"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class Restaurant(BaseORMModel, TimestampMixin):
    """Domain Entity representing a Partner Restaurant in RideEat Food Delivery."""

    __tablename__ = "restaurants"

    owner_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    open_time: Mapped[str] = mapped_column(String(16), nullable=False, default="07:00")
    close_time: Mapped[str] = mapped_column(String(16), nullable=False, default="22:30")
    is_open: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    banner_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    rating: Mapped[float] = mapped_column(Float, nullable=False, default=4.8)

    def toggle_open(self, is_open: bool) -> None:
        """Encapsulated domain method to open or close the restaurant."""
        self.is_open = bool(is_open)


class MenuItem(BaseORMModel, TimestampMixin):
    """Domain Entity representing a Dish/Beverage on a Restaurant's Menu."""

    __tablename__ = "menu_items"

    restaurant_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    price: Mapped[float] = mapped_column(Float, nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False, default="Main")
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    def update_price(self, new_price: float) -> None:
        """Encapsulated domain method validating and updating menu item price."""
        if new_price <= 0:
            raise BusinessRuleViolationException(
                "MenuItem price must be greater than 0 VND.",
                details={"new_price": new_price},
            )
        self.price = round(float(new_price), 0)

    def set_availability(self, available: bool) -> None:
        """Encapsulated domain method to mark dish available or sold out."""
        self.is_available = bool(available)


class FoodOrder(BaseORMModel, TimestampMixin):
    """Domain Entity representing a Customer Food Delivery Order with State Machine."""

    __tablename__ = "food_orders"

    customer_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    restaurant_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    driver_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)

    items_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    subtotal: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    delivery_fee: Mapped[float] = mapped_column(Float, nullable=False, default=15000.0)
    discount_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    total_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    delivery_address: Mapped[str] = mapped_column(String(255), nullable=False)
    delivery_lat: Mapped[float] = mapped_column(Float, nullable=False)
    delivery_lng: Mapped[float] = mapped_column(Float, nullable=False)

    status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default=FoodOrderStatus.PENDING.value,
        index=True,
    )
    payment_method: Mapped[str] = mapped_column(String(32), nullable=False, default="wallet")
    cancel_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    promo_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    assignment_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    assignment_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    @property
    def items(self) -> List[Dict[str, Any]]:
        """Deserialize items_json into structured list of order line items."""
        try:
            data = json.loads(self.items_json or "[]")
            return data if isinstance(data, list) else []
        except Exception:
            return []

    # --- Encapsulated Domain State Machine Transitions ---

    def confirm_by_restaurant(self) -> None:
        """Transition order from 'pending' -> 'confirmed' (idempotent if already confirmed)."""
        if self.status == FoodOrderStatus.CONFIRMED.value:
            return
        if self.status != FoodOrderStatus.PENDING.value:
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state=FoodOrderStatus.CONFIRMED.value,
            )
        self.status = FoodOrderStatus.CONFIRMED.value

    def mark_preparing(self) -> None:
        """Transition order from 'confirmed' (or 'pending') -> 'preparing'."""
        if self.status not in (
            FoodOrderStatus.PENDING.value,
            FoodOrderStatus.CONFIRMED.value,
        ):
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state=FoodOrderStatus.PREPARING.value,
            )
        self.status = FoodOrderStatus.PREPARING.value

    def assign_driver(self, driver_id: str) -> None:
        """Assign delivery driver concurrently (during pending/confirmed) or move to delivering if preparing."""
        if self.status not in (
            FoodOrderStatus.PENDING.value,
            FoodOrderStatus.CONFIRMED.value,
            FoodOrderStatus.PREPARING.value,
        ):
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state=FoodOrderStatus.DELIVERING.value,
            )
        if not driver_id or not driver_id.strip():
            raise BusinessRuleViolationException("Valid driver_id is required to assign delivery.")
        clean_driver_id = driver_id.strip()
        if self.driver_id and self.driver_id != clean_driver_id:
            raise BusinessRuleViolationException("Đơn hàng đã có tài xế khác nhận.")
        self.driver_id = clean_driver_id
        # Backward-compatible: only jump straight to delivering if kitchen already marked preparing
        if self.status == FoodOrderStatus.PREPARING.value:
            self.status = FoodOrderStatus.DELIVERING.value

    def assign_auto_driver(self, driver_id: str) -> None:
        """Assign an auto-dispatched driver without mutating kitchen status (confirmed/preparing)."""
        if self.status not in (
            FoodOrderStatus.PENDING.value,
            FoodOrderStatus.CONFIRMED.value,
            FoodOrderStatus.PREPARING.value,
        ):
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state="driver_assigned",
            )
        if not driver_id or not driver_id.strip():
            raise BusinessRuleViolationException("Valid driver_id is required to assign delivery.")
        clean_driver_id = driver_id.strip()
        if self.driver_id and self.driver_id != clean_driver_id:
            raise BusinessRuleViolationException("Đơn hàng đã có tài xế khác nhận.")
        self.driver_id = clean_driver_id

    def release_driver_for_reassign(self) -> None:
        """Release assigned driver before pickup while preserving kitchen order status."""
        if self.status not in (
            FoodOrderStatus.PENDING.value,
            FoodOrderStatus.CONFIRMED.value,
            FoodOrderStatus.PREPARING.value,
        ):
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state="driver_reassigned",
            )
        if not self.driver_id:
            raise BusinessRuleViolationException("Đơn hàng hiện chưa có tài xế nào được gán.")
        self.driver_id = None
        self.assignment_score = None
        self.assignment_reason = "Tài xế từ chối • Đang chuyển tài xế tối ưu kế tiếp..."

    def start_delivery(self, driver_id: Optional[str] = None) -> None:
        """Driver picks up prepared food from restaurant -> transition to 'delivering'."""
        if self.status not in (
            FoodOrderStatus.PREPARING.value,
            FoodOrderStatus.DELIVERING.value,
        ):
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state=FoodOrderStatus.DELIVERING.value,
            )
        if driver_id and driver_id.strip():
            clean_driver_id = driver_id.strip()
            if self.driver_id and self.driver_id != clean_driver_id:
                raise BusinessRuleViolationException("Chỉ tài xế đã nhận đơn mới có thể lấy món.")
            self.driver_id = clean_driver_id
        if not self.driver_id:
            raise BusinessRuleViolationException("Cần có tài xế nhận đơn trước khi giao.")
        self.status = FoodOrderStatus.DELIVERING.value

    def complete_delivery(self) -> None:
        """Transition order from 'delivering' -> 'completed'."""
        if self.status != FoodOrderStatus.DELIVERING.value:
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state=FoodOrderStatus.COMPLETED.value,
            )
        self.status = FoodOrderStatus.COMPLETED.value

    def cancel_order(self, reason: str = "Cancelled by customer", by_customer: bool = False) -> None:
        """Transition order to 'cancelled'. Customers can only cancel when neither restaurant nor driver accepted."""
        if by_customer:
            if self.status != FoodOrderStatus.PENDING.value or bool(self.driver_id):
                raise BusinessRuleViolationException(
                    "Không thể hủy đơn vì quán ăn hoặc tài xế đã nhận đơn hàng này."
                )
        if self.status not in (
            FoodOrderStatus.PENDING.value,
            FoodOrderStatus.CONFIRMED.value,
            FoodOrderStatus.PREPARING.value,
        ):
            raise InvalidStateTransitionException(
                entity_name="FoodOrder",
                current_state=self.status,
                target_state=FoodOrderStatus.CANCELLED.value,
            )
        self.status = FoodOrderStatus.CANCELLED.value
        self.cancel_reason = (reason or "Cancelled by customer").strip()

    def to_summary_dto(self, restaurant_name: str = ""):
        """Export food order to standard FoodOrderSummaryDTO contract."""
        from services.common.contracts.dtos import FoodOrderSummaryDTO
        from services.common.contracts.enums import PaymentMethod, PaymentStatus

        p_method = PaymentMethod.WALLET
        if self.payment_method in PaymentMethod._value2member_map_:
            p_method = PaymentMethod(self.payment_method)

        p_status = PaymentStatus.SUCCESS if self.status == FoodOrderStatus.COMPLETED.value else PaymentStatus.PENDING

        created_str = ""
        if hasattr(self, "created_at") and self.created_at:
            created_str = self.created_at.isoformat() if hasattr(self.created_at, "isoformat") else str(self.created_at)

        return FoodOrderSummaryDTO(
            order_id=self.id,
            customer_id=self.customer_id,
            restaurant_id=self.restaurant_id,
            restaurant_name=restaurant_name or f"Restaurant-{self.restaurant_id[:6]}",
            items_count=len(self.items),
            subtotal=self.subtotal,
            delivery_fee=self.delivery_fee,
            total_amount=self.total_amount,
            payment_method=p_method,
            payment_status=p_status,
            created_at=created_str or "2026-10-24T00:00:00Z",
        )
