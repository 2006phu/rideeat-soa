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


def derive_numeric_pickup_pin(order_id: Optional[str]) -> str:
    """Derive a deterministic 4-digit numeric-only pickup PIN (1000-9999) from an order ID."""
    seed = str(order_id or "0").strip() or "0"
    h = 0
    for ch in seed:
        h = (h * 31 + ord(ch)) % 9000
    return str(1000 + h)


FOOD_DELIVERY_MARKET_REFERENCE = (
    "GrabFood / ShopeeFood / beFood VN (12.000–15.000đ cho 2km đầu • 4.000–5.000đ/km • Đơn nhỏ <50k ~3.000đ)"
)

FOOD_DELIVERY_DEFAULTS: Dict[str, Any] = {
    "config_key": "default",
    "display_name": "Phí giao đồ ăn chuẩn RideFood VN",
    "base_delivery_fee": 15000.0,
    "base_distance_km": 2.0,
    "per_km_rate": 4500.0,
    "min_delivery_fee": 15000.0,
    "max_delivery_fee": 60000.0,
    "small_order_threshold": 50000.0,
    "small_order_fee": 0.0,
    "peak_weather_surcharge": 0.0,
}

FOOD_DELIVERY_BOUNDS: Dict[str, Any] = {
    "base_delivery_fee": (10000.0, 30000.0, "Phí giao cơ bản (km đầu)"),
    "base_distance_km": (0.0, 5.0, "Quãng đường đã bao gồm (km)"),
    "per_km_rate": (3000.0, 10000.0, "Phí mỗi km tiếp theo"),
    "min_delivery_fee": (10000.0, 25000.0, "Phí giao tối thiểu"),
    "max_delivery_fee": (30000.0, 120000.0, "Trần phí giao tối đa"),
    "small_order_threshold": (0.0, 150000.0, "Ngưỡng đơn hàng nhỏ"),
    "small_order_fee": (0.0, 10000.0, "Phụ phí đơn hàng nhỏ"),
    "peak_weather_surcharge": (0.0, 15000.0, "Phụ phí cao điểm / thời tiết"),
}


def get_food_delivery_bounds_payload() -> Dict[str, Any]:
    return {
        **{k: {"min": v[0], "max": v[1]} for k, v in FOOD_DELIVERY_BOUNDS.items()},
        "market_reference": FOOD_DELIVERY_MARKET_REFERENCE,
    }


def validate_food_delivery_pricing(values: Dict[str, float]) -> None:
    """Validate Vietnam market Min-Max bounds and min <= base <= max invariants."""
    for field, (low, high, label) in FOOD_DELIVERY_BOUNDS.items():
        if field not in values or values[field] is None:
            continue
        val = float(values[field])
        if val < low or val > high:
            unit = "km" if field == "base_distance_km" else "đ"
            fmt_low = f"{low:g}" if unit == "km" else f"{int(low):,}"
            fmt_high = f"{high:g}" if unit == "km" else f"{int(high):,}"
            raise BusinessRuleViolationException(
                f"{label} phải nằm trong khoảng {fmt_low}{unit} – {fmt_high}{unit}.",
                details={"field": field, "value": val, "min": low, "max": high},
            )
    if all(
        k in values and values[k] is not None
        for k in ("min_delivery_fee", "base_delivery_fee", "max_delivery_fee")
    ):
        min_fee = float(values["min_delivery_fee"])
        base_fee = float(values["base_delivery_fee"])
        max_fee = float(values["max_delivery_fee"])
        if min_fee > max_fee:
            raise BusinessRuleViolationException(
                "Phí giao tối thiểu không được vượt quá Trần phí giao tối đa.",
                details={"min_delivery_fee": min_fee, "max_delivery_fee": max_fee},
            )
        if base_fee < min_fee or base_fee > max_fee:
            raise BusinessRuleViolationException(
                "Phí giao cơ bản phải nằm giữa Phí tối thiểu và Trần phí giao tối đa.",
                details={
                    "min_delivery_fee": min_fee,
                    "base_delivery_fee": base_fee,
                    "max_delivery_fee": max_fee,
                },
            )


class FoodDeliveryPricingConfig(BaseORMModel, TimestampMixin):
    """Database-backed food delivery fee configuration editable by Admin."""

    __tablename__ = "food_delivery_pricing_configs"

    config_key: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False, default="default")
    display_name: Mapped[str] = mapped_column(String(80), nullable=False, default=FOOD_DELIVERY_DEFAULTS["display_name"])
    base_delivery_fee: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["base_delivery_fee"])
    base_distance_km: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["base_distance_km"])
    per_km_rate: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["per_km_rate"])
    min_delivery_fee: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["min_delivery_fee"])
    max_delivery_fee: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["max_delivery_fee"])
    small_order_threshold: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["small_order_threshold"])
    small_order_fee: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["small_order_fee"])
    peak_weather_surcharge: Mapped[float] = mapped_column(Float, nullable=False, default=FOOD_DELIVERY_DEFAULTS["peak_weather_surcharge"])
    updated_by: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    def calculate_delivery_fee(self, distance_km: float, subtotal: float) -> float:
        safe_dist = max(0.0, float(distance_km))
        extra_km = max(0.0, safe_dist - float(self.base_distance_km))
        raw = float(self.base_delivery_fee) + (extra_km * float(self.per_km_rate)) + float(self.peak_weather_surcharge)
        if float(self.small_order_fee) > 0 and float(subtotal) < float(self.small_order_threshold):
            raw += float(self.small_order_fee)
        clamped = min(float(self.max_delivery_fee), max(float(self.min_delivery_fee), raw))
        return round(clamped, 0)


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
    restaurant_name: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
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
    def pickup_pin(self) -> str:
        """Return deterministic 4-digit numeric-only pickup PIN for merchant/driver verification."""
        return derive_numeric_pickup_pin(self.id)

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
            restaurant_name=restaurant_name or self.restaurant_name or f"Restaurant-{self.restaurant_id[:6]}",
            items_count=len(self.items),
            subtotal=self.subtotal,
            delivery_fee=self.delivery_fee,
            total_amount=self.total_amount,
            payment_method=p_method,
            payment_status=p_status,
            created_at=created_str or "2026-10-24T00:00:00Z",
        )
