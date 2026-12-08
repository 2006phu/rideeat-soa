"""Food Application Service orchestrating Restaurants, Redis Menu Cache, Carts, Orders, WebSockets & Seed Data."""

import json
import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set
from fastapi import WebSocket

from app.ai_recommender import FoodAIRecommender
from app.cart_manager import RedisCartManager
from app.models import (
    FOOD_DELIVERY_DEFAULTS,
    FoodDeliveryPricingConfig,
    FoodOrder,
    FoodOrderStatus,
    MenuItem,
    Restaurant,
)
from app.repositories import FoodOrderRepository, MenuItemRepository, RestaurantRepository
from app.schemas import (
    CartAddItemRequest,
    CreateFoodOrderRequest,
    CreateMenuItemRequest,
    CreateRestaurantRequest,
    UpdateMenuItemRequest,
)
from services.common.cache.redis_client import ICacheProvider, RedisManager
from services.common.domain.auto_dispatcher import DriverAutoDispatcher
from services.common.domain.base_service import BaseApplicationService
from services.common.domain.stats import build_daily_weekly_stats, build_partner_earnings_stats
from services.common.exceptions import (
    BusinessRuleViolationException,
    EntityNotFoundException,
    ExternalServiceException,
)
from services.common.http_client import InterServiceHttpClient
from services.common.messaging.interfaces import DomainEvent, IEventPublisher
from services.common.observability.telemetry import record_order_state_transition

logger = logging.getLogger(__name__)
ORDER_AUTO_CANCEL_MINUTES = 5


async def _call_food_payment_internal(
    payment_client: Optional[InterServiceHttpClient],
    path: str,
    json_body: Dict[str, Any],
    user_id: str,
) -> Optional[Dict[str, Any]]:
    """Invoke payment-service internal Saga endpoint with authenticated service key."""
    if payment_client is None:
        return None
    internal_secret = os.getenv("INTERNAL_SERVICE_SECRET", "rideeat-internal-service-secret-2026")
    resp = await payment_client.request(
        method="POST",
        path=path,
        json_body=json_body,
        headers={
            "X-Internal-Service-Key": internal_secret,
            "X-User-ID": user_id,
            "X-User-Role": "admin",
        },
        raise_on_error=False,
    )
    return resp if isinstance(resp, dict) else None


async def _trigger_food_payment_rollback(
    payment_client: Optional[InterServiceHttpClient],
    order: FoodOrder,
    reason: str,
) -> Dict[str, Any]:
    """Synchronously trigger idempotent Saga refund on payment-service when a food order is cancelled."""
    fallback = {
        "refund_status": "pending_async",
        "refunded_amount": 0.0,
        "wallet_balance": None,
        "refund_transaction_id": None,
    }
    resp = await _call_food_payment_internal(
        payment_client=payment_client,
        path="/api/payments/rollback",
        json_body={
            "reference_id": order.id,
            "reference_type": "food_order",
            "user_id": order.customer_id,
            "reason": f"Hoàn tiền hủy đơn #{order.id[:8].upper()}: {reason}",
        },
        user_id=order.customer_id,
    )
    if not resp:
        return fallback
    return {
        "refund_status": str(resp.get("status") or "pending_async"),
        "refunded_amount": float(resp.get("refunded_amount") or 0.0),
        "wallet_balance": resp.get("wallet_balance"),
        "refund_transaction_id": resp.get("refund_transaction_id"),
    }


async def _trigger_food_payment_release(
    payment_client: Optional[InterServiceHttpClient],
    order: FoodOrder,
    restaurant_owner_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Release held escrow funds and split payouts (90% subtotal merchant, 90% delivery driver, 10% platform)."""
    fallback = {
        "payout_status": "pending_async",
        "merchant_payout": 0.0,
        "driver_payout": 0.0,
        "platform_fee": 0.0,
    }
    resp = await _call_food_payment_internal(
        payment_client=payment_client,
        path="/api/payments/release",
        json_body={
            "reference_id": order.id,
            "reference_type": "food_order",
            "driver_id": order.driver_id,
            "restaurant_id": order.restaurant_id,
            "restaurant_name": order.restaurant_name,
            "restaurant_owner_id": restaurant_owner_id,
            "subtotal": order.subtotal,
            "delivery_fee": order.delivery_fee,
            "total_amount": order.total_amount,
        },
        user_id=order.customer_id,
    )
    if not resp:
        return fallback
    return {
        "payout_status": str(resp.get("status") or "pending_async"),
        "merchant_payout": float(resp.get("merchant_amount") or 0.0),
        "driver_payout": float(resp.get("driver_amount") or 0.0),
        "platform_fee": float(resp.get("platform_fee") or 0.0),
    }


async def expire_stale_food_orders(
    session,
    event_bus: Optional[IEventPublisher] = None,
    ws_manager: Optional["OrderTrackingWebSocketManager"] = None,
    max_age_minutes: int = ORDER_AUTO_CANCEL_MINUTES,
    payment_client: Optional[InterServiceHttpClient] = None,
) -> List[FoodOrder]:
    """Auto-cancel pending/confirmed/preparing orders older than max_age_minutes."""
    repo = FoodOrderRepository(session=session)
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=max_age_minutes)
    expired_orders = await repo.list_expired_active_orders(cutoff)
    if not expired_orders:
        return []

    reason = f"Tự động hủy do quá {max_age_minutes} phút chưa hoàn tất"
    cancelled_orders: List[FoodOrder] = []
    for order in expired_orders:
        prev_status = order.status
        order.cancel_order(reason=reason)
        saved = await repo.save(order)
        record_order_state_transition("food", prev_status, saved.status)
        refund_info = await _trigger_food_payment_rollback(
            payment_client, saved, saved.cancel_reason or reason
        )
        saved.refund_status = refund_info["refund_status"]
        saved.refunded_amount = refund_info["refunded_amount"]
        saved.wallet_balance = refund_info["wallet_balance"]
        saved.refund_transaction_id = refund_info["refund_transaction_id"]
        cancelled_orders.append(saved)

        event_payload = {
            "order_id": saved.id,
            "customer_id": saved.customer_id,
            "restaurant_id": saved.restaurant_id,
            "restaurant_name": saved.restaurant_name,
            "reason": saved.cancel_reason,
            "status": saved.status,
            "total_amount": saved.total_amount,
            "payment_method": saved.payment_method,
            **refund_info,
        }
        if event_bus is not None:
            try:
                await event_bus.publish(
                    DomainEvent(
                        topic="order.cancelled",
                        source_service="food-service",
                        payload=event_payload,
                    )
                )
            except Exception as exc:
                logger.warning("Failed to publish auto-cancel event for %s: %s", saved.id, exc)
        if ws_manager is not None:
            try:
                await ws_manager.broadcast_to_order(
                    order_id=saved.id,
                    payload={"event": "order.cancelled", "order": event_payload},
                )
            except Exception as exc:
                logger.warning("Failed to broadcast auto-cancel WS for %s: %s", saved.id, exc)

    logger.info("Auto-cancelled %d expired food order(s) older than %d minutes.", len(cancelled_orders), max_age_minutes)
    return cancelled_orders


class OrderTrackingWebSocketManager:
    """OOP WebSocket Manager for real-time FoodOrder status streaming per order_id."""

    def __init__(self) -> None:
        self._rooms: Dict[str, List[WebSocket]] = {}

    async def connect(self, order_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        if order_id not in self._rooms:
            self._rooms[order_id] = []
        self._rooms[order_id].append(websocket)

    def disconnect(self, order_id: str, websocket: WebSocket) -> None:
        if order_id in self._rooms:
            if websocket in self._rooms[order_id]:
                self._rooms[order_id].remove(websocket)
            if not self._rooms[order_id]:
                self._rooms.pop(order_id, None)

    async def broadcast_to_order(self, order_id: str, payload: Dict[str, Any]) -> int:
        connections = list(self._rooms.get(order_id, []))
        delivered = 0
        stale: List[WebSocket] = []
        for ws in connections:
            try:
                await ws.send_json(payload)
                delivered += 1
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(order_id, ws)
        return delivered


class FoodApplicationService(BaseApplicationService[FoodOrderRepository]):
    """OOP Application Service orchestrating Restaurants, Redis-Cached Menus, Carts, Orders & Kafka Events."""

    MENU_CACHE_TTL_SECONDS: int = 600
    MENU_STOCK_WS_ROOM: str = "menu-stock"

    def __init__(
        self,
        order_repository: FoodOrderRepository,
        restaurant_repository: RestaurantRepository,
        menu_repository: MenuItemRepository,
        cache_provider: ICacheProvider,
        cart_manager: RedisCartManager,
        event_publisher: Optional[IEventPublisher],
        promo_client: InterServiceHttpClient,
        ws_manager: OrderTrackingWebSocketManager,
        ai_recommender: FoodAIRecommender,
        auto_dispatcher: Optional[DriverAutoDispatcher] = None,
        payment_client: Optional[InterServiceHttpClient] = None,
        delivery_pricing_repo: Optional[Any] = None,
    ) -> None:
        super().__init__(repository=order_repository, event_publisher=event_publisher)
        self._restaurant_repo = restaurant_repository
        self._menu_repo = menu_repository
        self._cache = cache_provider
        self._cart_manager = cart_manager
        self._promo_client = promo_client
        self._ws_manager = ws_manager
        self._ai_recommender = ai_recommender
        self._auto_dispatcher = auto_dispatcher
        self._payment_client = payment_client
        self._delivery_pricing_repo = delivery_pricing_repo

    @staticmethod
    def _menu_cache_key(restaurant_id: str) -> str:
        return f"food:menu:{restaurant_id}"

    async def _compute_delivery_fee(self, distance_km: float, subtotal: float) -> float:
        """Calculate food delivery fee using DB config, falling back to Redis cache then VN defaults."""
        if self._delivery_pricing_repo is not None and hasattr(
            self._delivery_pricing_repo, "get_or_seed_default"
        ):
            try:
                cfg = await self._delivery_pricing_repo.get_or_seed_default()
                if self._cache is not None and hasattr(self._cache, "get_json"):
                    try:
                        if await self._cache.get_json("food:pricing:delivery") is None:
                            await self._cache.set_json(
                                "food:pricing:delivery",
                                {
                                    "base_delivery_fee": cfg.base_delivery_fee,
                                    "base_distance_km": cfg.base_distance_km,
                                    "per_km_rate": cfg.per_km_rate,
                                    "min_delivery_fee": cfg.min_delivery_fee,
                                    "max_delivery_fee": cfg.max_delivery_fee,
                                    "small_order_threshold": cfg.small_order_threshold,
                                    "small_order_fee": cfg.small_order_fee,
                                    "peak_weather_surcharge": cfg.peak_weather_surcharge,
                                },
                                ttl_seconds=0,
                            )
                    except Exception:
                        pass
                return cfg.calculate_delivery_fee(distance_km=distance_km, subtotal=subtotal)
            except Exception as exc:
                logger.warning("Failed reading DB delivery pricing, trying Redis cache: %s", exc)
        if self._cache is not None and hasattr(self._cache, "get_json"):
            try:
                cached = await self._cache.get_json("food:pricing:delivery")
                if isinstance(cached, dict) and "base_delivery_fee" in cached:
                    ephemeral_cfg = FoodDeliveryPricingConfig(
                        base_delivery_fee=float(cached.get("base_delivery_fee", FOOD_DELIVERY_DEFAULTS["base_delivery_fee"])),
                        base_distance_km=float(cached.get("base_distance_km", FOOD_DELIVERY_DEFAULTS["base_distance_km"])),
                        per_km_rate=float(cached.get("per_km_rate", FOOD_DELIVERY_DEFAULTS["per_km_rate"])),
                        min_delivery_fee=float(cached.get("min_delivery_fee", FOOD_DELIVERY_DEFAULTS["min_delivery_fee"])),
                        max_delivery_fee=float(cached.get("max_delivery_fee", FOOD_DELIVERY_DEFAULTS["max_delivery_fee"])),
                        small_order_threshold=float(cached.get("small_order_threshold", FOOD_DELIVERY_DEFAULTS["small_order_threshold"])),
                        small_order_fee=float(cached.get("small_order_fee", FOOD_DELIVERY_DEFAULTS["small_order_fee"])),
                        peak_weather_surcharge=float(cached.get("peak_weather_surcharge", FOOD_DELIVERY_DEFAULTS["peak_weather_surcharge"])),
                    )
                    return ephemeral_cfg.calculate_delivery_fee(distance_km=distance_km, subtotal=subtotal)
            except Exception as exc:
                logger.warning("Failed reading Redis delivery pricing cache, using VN default: %s", exc)
        extra_km = max(0.0, float(distance_km) - 2.0)
        raw = 15000.0 + (extra_km * 4500.0)
        return round(min(60000.0, max(15000.0, raw)), 0)

    # --- Restaurant & Redis-Cached Menu Operations ---

    async def list_owned_restaurant_ids(self, owner_id: str) -> List[str]:
        """Return restaurant IDs owned by the given merchant user."""
        if not self._restaurant_repo or not owner_id:
            return []
        return await self._restaurant_repo.list_ids_by_owner(owner_id)

    async def list_restaurants(
        self,
        category: Optional[str] = None,
        only_open: bool = False,
        search: Optional[str] = None,
    ) -> List[Restaurant]:
        return await self._restaurant_repo.list_restaurants(
            category=category,
            only_open=only_open,
            search=search,
        )

    async def get_restaurant(self, restaurant_id: str) -> Restaurant:
        return await self._restaurant_repo.get_by_id_or_raise(restaurant_id)

    async def create_restaurant(self, owner_id: str, req: CreateRestaurantRequest) -> Restaurant:
        restaurant = Restaurant(
            owner_id=owner_id,
            name=req.name,
            address=req.address,
            latitude=req.latitude,
            longitude=req.longitude,
            category=req.category,
            open_time=req.open_time,
            close_time=req.close_time,
            banner_url=req.banner_url,
            rating=req.rating,
            is_open=True,
        )
        return await self._restaurant_repo.save(restaurant)

    async def toggle_restaurant_open(self, restaurant_id: str, is_open: bool) -> Restaurant:
        restaurant = await self._restaurant_repo.get_by_id_or_raise(restaurant_id)
        restaurant.toggle_open(is_open)
        saved = await self._restaurant_repo.save(restaurant)
        if self._ws_manager is not None:
            await self._ws_manager.broadcast_to_order(
                order_id=self.MENU_STOCK_WS_ROOM,
                payload={
                    "event": "restaurant.open_changed",
                    "restaurant_id": saved.id,
                    "is_open": saved.is_open,
                },
            )
        return saved

    async def get_restaurant_menu(self, restaurant_id: str) -> List[Dict[str, Any]]:
        """Retrieve restaurant menu from Redis cache first, otherwise load from DB and populate cache."""
        cache_key = self._menu_cache_key(restaurant_id)
        cached = await self._cache.get_json(cache_key)
        if cached and isinstance(cached, list):
            return cached

        await self._restaurant_repo.get_by_id_or_raise(restaurant_id)
        items = await self._menu_repo.list_by_restaurant(restaurant_id)
        serialized = [
            {
                "id": item.id,
                "restaurant_id": item.restaurant_id,
                "name": item.name,
                "description": item.description,
                "price": item.price,
                "category": item.category,
                "image_url": item.image_url,
                "is_available": item.is_available,
                "created_at": item.created_at.isoformat(),
                "updated_at": item.updated_at.isoformat(),
            }
            for item in items
        ]
        await self._cache.set_json(cache_key, serialized, ttl_seconds=self.MENU_CACHE_TTL_SECONDS)
        return serialized

    async def add_menu_item(self, restaurant_id: str, req: CreateMenuItemRequest) -> MenuItem:
        await self._restaurant_repo.get_by_id_or_raise(restaurant_id)
        item = MenuItem(
            restaurant_id=restaurant_id,
            name=req.name,
            description=req.description,
            price=req.price,
            category=req.category,
            image_url=req.image_url,
            is_available=req.is_available,
        )
        saved = await self._menu_repo.save(item)
        await self._cache.delete(self._menu_cache_key(restaurant_id))
        if self._ws_manager is not None:
            await self._ws_manager.broadcast_to_order(
                order_id=self.MENU_STOCK_WS_ROOM,
                payload={
                    "event": "menu.item_added",
                    "restaurant_id": restaurant_id,
                    "item": {
                        "id": saved.id,
                        "restaurant_id": saved.restaurant_id,
                        "name": saved.name,
                        "description": saved.description,
                        "price": saved.price,
                        "category": saved.category,
                        "image_url": saved.image_url,
                        "is_available": saved.is_available,
                    },
                },
            )
        return saved

    async def update_menu_item(
        self,
        restaurant_id: str,
        item_id: str,
        req: UpdateMenuItemRequest,
    ) -> MenuItem:
        item = await self._menu_repo.get_by_id_or_raise(item_id)
        if item.restaurant_id != restaurant_id:
            raise EntityNotFoundException("MenuItem", item_id)
        if req.price is not None:
            item.update_price(req.price)
        if req.is_available is not None:
            item.set_availability(req.is_available)
        saved = await self._menu_repo.save(item)
        await self._cache.delete(self._menu_cache_key(restaurant_id))
        if self._ws_manager is not None:
            await self._ws_manager.broadcast_to_order(
                order_id=self.MENU_STOCK_WS_ROOM,
                payload={
                    "event": "menu.stock_changed",
                    "restaurant_id": restaurant_id,
                    "item_id": saved.id,
                    "is_available": saved.is_available,
                    "price": saved.price,
                },
            )
        return saved

    # --- Shopping Cart Operations ---

    async def get_user_cart(self, user_id: str) -> Dict[str, Any]:
        return await self._cart_manager.get_cart(user_id)

    async def add_to_cart(self, user_id: str, req: CartAddItemRequest) -> Dict[str, Any]:
        restaurant = await self._restaurant_repo.get_by_id_or_raise(req.restaurant_id)
        if not restaurant.is_open:
            raise BusinessRuleViolationException(f"Restaurant '{restaurant.name}' is currently closed.")
        menu_item = await self._menu_repo.get_by_id_or_raise(req.menu_item_id)
        if menu_item.restaurant_id != restaurant.id:
            raise BusinessRuleViolationException("Selected menu item does not belong to the specified restaurant.")
        if not menu_item.is_available:
            raise BusinessRuleViolationException(f"Menu item '{menu_item.name}' is currently sold out.")

        return await self._cart_manager.add_item(
            user_id=user_id,
            restaurant_id=restaurant.id,
            menu_item_id=menu_item.id,
            name=menu_item.name,
            price=menu_item.price,
            quantity=req.quantity,
            image_url=menu_item.image_url,
        )

    async def remove_from_cart(self, user_id: str, menu_item_id: str) -> Dict[str, Any]:
        return await self._cart_manager.remove_item(user_id=user_id, menu_item_id=menu_item_id)

    async def clear_user_cart(self, user_id: str) -> Dict[str, Any]:
        return await self._cart_manager.clear_cart(user_id)

    # --- Food Order Lifecycle & State Machine ---

    async def _resolve_promo_discount(
        self,
        promo_code: Optional[str],
        subtotal: float,
        delivery_fee: float,
        customer_id: str,
        consume_voucher: bool = False,
    ) -> float:
        if not promo_code or not promo_code.strip():
            return 0.0
        code = promo_code.strip().upper()
        if self._promo_client is not None:
            try:
                promo_resp = await self._promo_client.request(
                    method="POST",
                    path="/api/promos/validate",
                    json_body={
                        "code": code,
                        "order_amount": subtotal,
                        "service_type": "food",
                        "user_id": customer_id,
                        "consume_voucher": consume_voucher,
                    },
                    raise_on_error=True,
                )
                if promo_resp and isinstance(promo_resp, dict) and "discount_amount" in promo_resp:
                    return min(subtotal + delivery_fee, max(0.0, round(float(promo_resp["discount_amount"]), 0)))
            except ExternalServiceException as exc:
                err_msg = str(exc)
                if "Client error" in err_msg or "400" in err_msg or "404" in err_msg or "422" in err_msg:
                    raise BusinessRuleViolationException(
                        f"Mã khuyến mãi '{code}' không hợp lệ hoặc chưa đạt điều kiện áp dụng."
                    )
                logger.warning("Promo service unavailable during food order validation, using fallback: %s", err_msg)

        if code in ("FREESHIP", "FREE_SHIP"):
            return delivery_fee
        if code in ("RIDEEAT20", "FOOD20"):
            return min(35000.0, round(subtotal * 0.20, 0))
        if code in ("WELCOME50", "RIDEEAT50"):
            return min(50000.0, round(subtotal * 0.50, 0))
        return 0.0

    async def create_order(self, customer_id: str, req: CreateFoodOrderRequest) -> FoodOrder:
        """Create a FoodOrder from either explicit items or the customer's Redis cart, then emit 'order.created'."""
        order_items: List[Dict[str, Any]] = []
        restaurant_id = req.restaurant_id

        if req.items:
            for item_in in req.items:
                menu_item = await self._menu_repo.get_by_id(item_in.menu_item_id)
                if menu_item is not None:
                    if not menu_item.is_available:
                        raise BusinessRuleViolationException(f"Dish '{menu_item.name}' is currently unavailable.")
                    if restaurant_id is None:
                        restaurant_id = menu_item.restaurant_id
                    elif restaurant_id != menu_item.restaurant_id:
                        raise BusinessRuleViolationException("All items in a food order must belong to the same restaurant.")
                    order_items.append(
                        {
                            "menu_item_id": menu_item.id,
                            "name": menu_item.name,
                            "price": menu_item.price,
                            "quantity": item_in.quantity,
                            "line_total": round(menu_item.price * item_in.quantity, 0),
                        }
                    )
                elif item_in.name and item_in.price is not None:
                    item_price = float(item_in.price)
                    order_items.append(
                        {
                            "menu_item_id": item_in.menu_item_id,
                            "name": item_in.name,
                            "price": item_price,
                            "quantity": item_in.quantity,
                            "line_total": round(item_price * item_in.quantity, 0),
                        }
                    )
                else:
                    raise BusinessRuleViolationException(f"Menu item '{item_in.menu_item_id}' not found.")
        else:
            cart = await self._cart_manager.get_cart(customer_id)
            raw_cart_items = list(cart.get("items", []))
            for ci in raw_cart_items:
                mid = ci.get("menu_item_id")
                if mid:
                    db_item = await self._menu_repo.get_by_id(mid)
                    if db_item is not None and not db_item.is_available:
                        raise BusinessRuleViolationException(f"Dish '{db_item.name}' is currently unavailable.")
                order_items.append(ci)
            if not restaurant_id:
                restaurant_id = cart.get("restaurant_id")

        if not order_items:
            raise BusinessRuleViolationException(
                "Cannot create an empty food order. Add items to cart or specify items in the request."
            )

        restaurant = await self._restaurant_repo.get_by_id(restaurant_id) if restaurant_id else None
        if restaurant is None:
            if restaurant_id:
                raise EntityNotFoundException("Restaurant", str(restaurant_id))
            all_rests = await self._restaurant_repo.list_restaurants()
            restaurant = all_rests[0] if all_rests else None
        if restaurant is None:
            raise BusinessRuleViolationException("No active restaurant found for this order.")
        if not restaurant.is_open:
            raise BusinessRuleViolationException(f"Restaurant '{restaurant.name}' is currently closed.")

        subtotal = round(sum(float(i["price"]) * int(i["quantity"]) for i in order_items), 0)
        dist_km = RedisManager.haversine_km(
            restaurant.latitude,
            restaurant.longitude,
            req.delivery_lat,
            req.delivery_lng,
        )
        delivery_fee = await self._compute_delivery_fee(distance_km=dist_km, subtotal=subtotal)
        discount_amount = await self._resolve_promo_discount(
            req.promo_code,
            subtotal=subtotal,
            delivery_fee=delivery_fee,
            customer_id=customer_id,
            consume_voucher=True,
        )
        total_amount = max(0.0, round(subtotal + delivery_fee - discount_amount, 0))

        order = FoodOrder(
            customer_id=customer_id,
            restaurant_id=restaurant.id,
            restaurant_name=restaurant.name,
            items_json=json.dumps(order_items, ensure_ascii=False),
            subtotal=subtotal,
            delivery_fee=delivery_fee,
            discount_amount=discount_amount,
            total_amount=total_amount,
            delivery_address=req.delivery_address,
            delivery_lat=req.delivery_lat,
            delivery_lng=req.delivery_lng,
            payment_method=req.payment_method,
            promo_code=req.promo_code.strip().upper() if req.promo_code else None,
        )
        saved = await self._repository.save(order)
        record_order_state_transition("food", None, saved.status)
        await self._cart_manager.clear_cart(customer_id)

        await self.publish_domain_event(
            topic="order.created",
            source_service="food-service",
            payload={
                "order_id": saved.id,
                "customer_id": saved.customer_id,
                "restaurant_id": saved.restaurant_id,
                "restaurant_name": restaurant.name,
                "total_amount": saved.total_amount,
                "payment_method": saved.payment_method,
                "status": saved.status,
            },
        )

        # Auto-confirm when restaurant is open and all dishes are enabled
        if getattr(req, "auto_confirm", True) and restaurant.is_open:
            prev_status = saved.status
            saved.confirm_by_restaurant()
            saved = await self._repository.save(saved)
            record_order_state_transition("food", prev_status, saved.status)
            confirm_payload = {
                "order_id": saved.id,
                "customer_id": saved.customer_id,
                "restaurant_id": saved.restaurant_id,
                "status": saved.status,
                "total_amount": saved.total_amount,
                "auto_confirmed": True,
            }
            await self.publish_domain_event(
                topic="order.confirmed",
                source_service="food-service",
                payload=confirm_payload,
            )
            await self._ws_manager.broadcast_to_order(
                order_id=saved.id,
                payload={"event": "order.confirmed", "order": confirm_payload},
            )

        # Auto-assign best motorbike driver around restaurant location
        if getattr(req, "auto_dispatch", True) and self._auto_dispatcher is not None:
            saved = await self._auto_assign_food_driver(saved, restaurant=restaurant)
        return saved

    async def _auto_assign_food_driver(
        self,
        order: FoodOrder,
        restaurant: Optional[Restaurant] = None,
        excluded_driver_ids: Optional[Set[str]] = None,
        previous_driver_id: Optional[str] = None,
    ) -> FoodOrder:
        """Select optimal motorbike driver near the restaurant and assign without cancelling order."""
        if self._auto_dispatcher is None:
            return order
        if restaurant is None:
            restaurant = await self._restaurant_repo.get_by_id(order.restaurant_id)
        if restaurant is None:
            return order

        busy_ids: Set[str] = set()
        trip_counts: Dict[str, int] = {}
        if hasattr(self._repository, "list_busy_driver_ids"):
            busy_ids = await self._repository.list_busy_driver_ids()
        if hasattr(self._repository, "count_recent_deliveries_by_driver"):
            trip_counts = await self._repository.count_recent_deliveries_by_driver()

        selection = await self._auto_dispatcher.select_best_driver(
            origin_lat=restaurant.latitude,
            origin_lng=restaurant.longitude,
            required_vehicle_types=["motorbike"],
            busy_driver_ids=busy_ids,
            excluded_driver_ids=excluded_driver_ids,
            driver_trip_counts=trip_counts,
        )
        if selection is None:
            return order

        order.assign_auto_driver(driver_id=selection.driver_id)
        order.assignment_score = selection.score
        order.assignment_reason = selection.reason
        saved = await self._repository.save(order)

        payload = {
            "order_id": saved.id,
            "customer_id": saved.customer_id,
            "driver_id": saved.driver_id,
            "previous_driver_id": previous_driver_id,
            "status": saved.status,
            "assignment_score": saved.assignment_score,
            "assignment_reason": saved.assignment_reason,
        }
        await self.publish_domain_event(
            topic="order.driver_assigned",
            source_service="food-service",
            payload=payload,
        )
        if previous_driver_id:
            await self._ws_manager.broadcast_to_order(
                order_id=saved.id,
                payload={"event": "order.driver_reassigned", **payload},
            )
        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={"event": "order.driver_assigned", **payload},
        )
        return saved

    async def auto_cancel_expired_orders(self, max_age_minutes: int = ORDER_AUTO_CANCEL_MINUTES) -> List[FoodOrder]:
        """Auto-cancel uncompleted orders older than max_age_minutes."""
        return await expire_stale_food_orders(
            session=self._repository._session,
            event_bus=self._event_publisher,
            ws_manager=self._ws_manager,
            max_age_minutes=max_age_minutes,
            payment_client=self._payment_client,
        )

    async def get_order(self, order_id: str, retry_auto_dispatch: bool = False) -> FoodOrder:
        await self.auto_cancel_expired_orders()
        order = await self._repository.get_by_id_or_raise(order_id)
        if (
            retry_auto_dispatch
            and not order.driver_id
            and order.status
            in (
                FoodOrderStatus.PENDING.value,
                FoodOrderStatus.CONFIRMED.value,
                FoodOrderStatus.PREPARING.value,
            )
            and self._auto_dispatcher is not None
        ):
            rejected = await self._auto_dispatcher.get_rejected_drivers(f"food:{order.id}")
            if rejected:
                order = await self._auto_assign_food_driver(order, excluded_driver_ids=rejected)
        return order

    async def list_orders_for_user(
        self,
        user_id: str,
        role: str,
        restaurant_id: Optional[str] = None,
        skip: int = 0,
        limit: int = 50,
    ) -> List[FoodOrder]:
        await self.auto_cancel_expired_orders()
        if role == "restaurant":
            owned_ids = await self._restaurant_repo.list_ids_by_owner(user_id)
            if restaurant_id:
                if restaurant_id in owned_ids:
                    return await self._repository.list_by_restaurant(restaurant_id, skip=skip, limit=limit)
                return []
            if owned_ids:
                return await self._repository.list_by_restaurants(owned_ids, skip=skip, limit=limit)
            return []
        if restaurant_id and role == "admin":
            return await self._repository.list_by_restaurant(restaurant_id, skip=skip, limit=limit)
        if role == "driver":
            return await self._repository.list_by_driver(user_id, skip=skip, limit=limit)
        if role == "admin":
            return await self._repository.list_all(skip=skip, limit=limit)
        return await self._repository.list_by_customer(user_id, skip=skip, limit=limit)

    async def get_admin_stats(self) -> Dict[str, Any]:
        """Return today & 7-day rolling food order counts and delivered revenue (UTC+7)."""
        cutoff = datetime.now(timezone.utc) - timedelta(days=8)
        records = await self._repository.list_since(cutoff)
        return build_daily_weekly_stats(
            records,
            amount_attr="total_amount",
            completed_status=FoodOrderStatus.COMPLETED.value,
            cancelled_status=FoodOrderStatus.CANCELLED.value,
        )

    async def get_merchant_stats(
        self,
        owner_id: str,
        role: str,
        restaurant_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Return real UTC+7 today & all-time revenue (food subtotal), gross total, and delivery counts for a merchant."""
        records: List[FoodOrder] = []
        if role == "admin":
            if restaurant_id:
                records = (
                    await self._repository.list_all_by_restaurants([restaurant_id])
                    if hasattr(self._repository, "list_all_by_restaurants")
                    else await self._repository.list_by_restaurants([restaurant_id], skip=0, limit=2000)
                )
            else:
                records = await self._repository.list_all(skip=0, limit=2000)
        else:
            owned_ids = await self._restaurant_repo.list_ids_by_owner(owner_id)
            if restaurant_id:
                target_ids = [restaurant_id] if restaurant_id in owned_ids else []
            else:
                target_ids = owned_ids
            if target_ids:
                records = (
                    await self._repository.list_all_by_restaurants(target_ids)
                    if hasattr(self._repository, "list_all_by_restaurants")
                    else await self._repository.list_by_restaurants(target_ids, skip=0, limit=2000)
                )

        return build_partner_earnings_stats(
            records,
            earning_getter=lambda o: round(float(getattr(o, "subtotal", 0.0) or 0.0) * 0.90, 0),
            gross_getter=lambda o: float(getattr(o, "total_amount", 0.0) or 0.0),
            completed_status=FoodOrderStatus.COMPLETED.value,
            cancelled_status=FoodOrderStatus.CANCELLED.value,
        )

    async def get_driver_stats(self, driver_id: str) -> Dict[str, Any]:
        """Return real UTC+7 today & all-time food delivery earnings (90% of delivery_fee) and counts for a driver."""
        records = (
            await self._repository.list_all_by_driver(driver_id)
            if hasattr(self._repository, "list_all_by_driver")
            else await self._repository.list_by_driver(driver_id, skip=0, limit=2000)
        )
        return build_partner_earnings_stats(
            records,
            earning_getter=lambda o: round(float(getattr(o, "delivery_fee", 0.0) or 0.0) * 0.90, 0),
            gross_getter=lambda o: float(getattr(o, "total_amount", 0.0) or 0.0),
            completed_status=FoodOrderStatus.COMPLETED.value,
            cancelled_status=FoodOrderStatus.CANCELLED.value,
        )

    async def list_available_orders(self, skip: int = 0, limit: int = 50) -> List[FoodOrder]:
        """List confirmed/prepared food orders waiting for a delivery driver."""
        await self.auto_cancel_expired_orders()
        return await self._repository.list_available_for_driver(skip=skip, limit=limit)

    async def prepare_order(self, order_id: str) -> FoodOrder:
        """Restaurant marks food order as ready for pickup ('preparing') and notifies drivers."""
        order = await self._repository.get_by_id_or_raise(order_id)
        prev_status = order.status
        order.mark_preparing()
        saved = await self._repository.save(order)
        record_order_state_transition("food", prev_status, saved.status)
        event_payload = {
            "order_id": saved.id,
            "customer_id": saved.customer_id,
            "restaurant_id": saved.restaurant_id,
            "status": saved.status,
            "total_amount": saved.total_amount,
        }
        await self.publish_domain_event(
            topic="order.preparing",
            source_service="food-service",
            payload=event_payload,
        )
        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={"event": "order.preparing", "order": event_payload},
        )
        return saved

    async def confirm_order(self, order_id: str) -> FoodOrder:
        """Restaurant confirms a pending food order; transitions to 'confirmed' and emits 'order.confirmed'."""
        order = await self._repository.get_by_id_or_raise(order_id)
        prev_status = order.status
        order.confirm_by_restaurant()
        saved = await self._repository.save(order)
        record_order_state_transition("food", prev_status, saved.status)

        event_payload = {
            "order_id": saved.id,
            "customer_id": saved.customer_id,
            "restaurant_id": saved.restaurant_id,
            "status": saved.status,
            "total_amount": saved.total_amount,
        }
        await self.publish_domain_event(
            topic="order.confirmed",
            source_service="food-service",
            payload=event_payload,
        )
        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={"event": "order.confirmed", "order": event_payload},
        )
        return saved

    async def assign_driver(self, order_id: str, driver_id: str) -> FoodOrder:
        """Assign a delivery driver concurrently (while pending/confirmed) or start delivering if preparing."""
        order = await self._repository.get_by_id_or_raise(order_id)
        prev_status = order.status
        order.assign_driver(driver_id=driver_id)
        saved = await self._repository.save(order)
        record_order_state_transition("food", prev_status, saved.status)

        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={
                "event": "order.driver_assigned",
                "order_id": saved.id,
                "driver_id": saved.driver_id,
                "status": saved.status,
            },
        )
        return saved

    async def pickup_order(self, order_id: str, driver_id: str) -> FoodOrder:
        """Driver picks up prepared food at the restaurant and starts delivery."""
        order = await self._repository.get_by_id_or_raise(order_id)
        prev_status = order.status
        order.start_delivery(driver_id=driver_id)
        saved = await self._repository.save(order)
        record_order_state_transition("food", prev_status, saved.status)

        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={
                "event": "order.delivering",
                "order_id": saved.id,
                "driver_id": saved.driver_id,
                "status": saved.status,
            },
        )
        return saved

    async def complete_order(self, order_id: str) -> FoodOrder:
        """Mark food delivery as completed, release held escrow payout (90/90/10), and emit 'order.completed'."""
        order = await self._repository.get_by_id_or_raise(order_id)
        prev_status = order.status
        order.complete_delivery()
        saved = await self._repository.save(order)
        record_order_state_transition("food", prev_status, saved.status)

        restaurant_owner_id: Optional[str] = None
        if self._restaurant_repo is not None:
            rest = await self._restaurant_repo.get_by_id(saved.restaurant_id)
            if rest is not None:
                restaurant_owner_id = rest.owner_id
                if not saved.restaurant_name:
                    saved.restaurant_name = rest.name

        payout_info = await _trigger_food_payment_release(
            self._payment_client,
            saved,
            restaurant_owner_id=restaurant_owner_id,
        )
        saved.payout_status = payout_info["payout_status"]
        saved.merchant_payout = payout_info["merchant_payout"]
        saved.driver_payout = payout_info["driver_payout"]
        saved.platform_fee = payout_info["platform_fee"]

        event_payload = {
            "order_id": saved.id,
            "customer_id": saved.customer_id,
            "restaurant_id": saved.restaurant_id,
            "restaurant_name": saved.restaurant_name,
            "restaurant_owner_id": restaurant_owner_id,
            "driver_id": saved.driver_id,
            "subtotal": saved.subtotal,
            "delivery_fee": saved.delivery_fee,
            "total_amount": saved.total_amount,
            "payment_method": saved.payment_method,
            "status": saved.status,
            **payout_info,
        }
        await self.publish_domain_event(
            topic="order.completed",
            source_service="food-service",
            payload=event_payload,
        )
        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={"event": "order.completed", "order": event_payload},
        )
        return saved

    async def reject_and_reassign_driver(
        self,
        order_id: str,
        rejecting_driver_id: str,
        reason: str = "Tài xế từ chối giao đơn",
    ) -> FoodOrder:
        """Release the rejecting shipper without cancelling the customer order and auto-assign next best motorbike."""
        order = await self._repository.get_by_id_or_raise(order_id)
        excluded: Set[str] = {rejecting_driver_id} if rejecting_driver_id else set()
        if self._auto_dispatcher is not None and rejecting_driver_id:
            excluded = await self._auto_dispatcher.record_rejection(f"food:{order.id}", rejecting_driver_id)

        prev_status = order.status
        order.release_driver_for_reassign()
        saved = await self._repository.save(order)
        record_order_state_transition("food", prev_status, saved.status)

        payload = {
            "order_id": saved.id,
            "customer_id": saved.customer_id,
            "restaurant_id": saved.restaurant_id,
            "previous_driver_id": rejecting_driver_id,
            "driver_id": None,
            "reason": reason,
            "status": saved.status,
            "assignment_reason": saved.assignment_reason,
        }
        await self.publish_domain_event(
            topic="order.driver_rejected",
            source_service="food-service",
            payload=payload,
        )
        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={"event": "order.driver_searching", **payload},
        )

        if self._auto_dispatcher is not None:
            saved = await self._auto_assign_food_driver(
                saved,
                excluded_driver_ids=excluded,
                previous_driver_id=rejecting_driver_id,
            )
        return saved

    async def cancel_order(self, order_id: str, reason: str, by_customer: bool = False) -> FoodOrder:
        """Cancel a food order, trigger Saga payment rollback, and emit 'order.cancelled'."""
        order = await self._repository.get_by_id_or_raise(order_id)
        assigned_driver_id = order.driver_id
        prev_status = order.status
        order.cancel_order(reason=reason, by_customer=by_customer)
        saved = await self._repository.save(order)
        record_order_state_transition("food", prev_status, saved.status)
        if self._auto_dispatcher is not None and assigned_driver_id:
            await self._auto_dispatcher.release_driver_lock(assigned_driver_id)

        refund_info = await _trigger_food_payment_rollback(
            self._payment_client, saved, saved.cancel_reason or reason
        )
        saved.refund_status = refund_info["refund_status"]
        saved.refunded_amount = refund_info["refunded_amount"]
        saved.wallet_balance = refund_info["wallet_balance"]
        saved.refund_transaction_id = refund_info["refund_transaction_id"]

        event_payload = {
            "order_id": saved.id,
            "customer_id": saved.customer_id,
            "restaurant_id": saved.restaurant_id,
            "restaurant_name": saved.restaurant_name,
            "reason": saved.cancel_reason,
            "status": saved.status,
            "total_amount": saved.total_amount,
            "payment_method": saved.payment_method,
            **refund_info,
        }
        await self.publish_domain_event(
            topic="order.cancelled",
            source_service="food-service",
            payload=event_payload,
        )
        await self._ws_manager.broadcast_to_order(
            order_id=saved.id,
            payload={"event": "order.cancelled", "order": event_payload},
        )
        return saved

    async def get_ai_recommendation(
        self,
        mood: str,
        weather: str,
        budget_vnd: float,
    ) -> Dict[str, Any]:
        """Gather available dishes across restaurants and ask FoodAIRecommender for tailored picks."""
        restaurants = await self._restaurant_repo.list_restaurants(only_open=True, limit=20)
        catalog_dishes: List[Dict[str, Any]] = []
        for rest in restaurants:
            menu = await self.get_restaurant_menu(rest.id)
            for item in menu:
                if item.get("is_available", True):
                    catalog_dishes.append(
                        {
                            "menu_item_id": item["id"],
                            "name": item["name"],
                            "description": item["description"],
                            "price": item["price"],
                            "category": item["category"],
                            "restaurant_id": rest.id,
                            "restaurant_name": rest.name,
                        }
                    )
        return await self._ai_recommender.recommend(
            mood=mood,
            weather=weather,
            budget_vnd=budget_vnd,
            catalog_dishes=catalog_dishes,
        )


async def seed_initial_vietnamese_restaurants(session) -> None:
    """Idempotently seed 4 Vietnamese partner restaurants (owned by demo-restaurant-001..004) and distribute 30 dishes."""
    from sqlalchemy import select, update
    from app.models import Restaurant

    rest_repo = RestaurantRepository(session=session)
    menu_repo = MenuItemRepository(session=session)

    seeds = [
        {
            "id": "rest-pho-thin-01",
            "owner_id": "demo-restaurant-001",
            "name": "Phở Thìn & Bún Bò Huế Gia Truyền",
            "address": "120 Nguyễn Thị Minh Khai, Quận 1, TP.HCM",
            "latitude": 10.7798,
            "longitude": 106.6945,
            "category": "Phở & Bún Bò Huế",
            "open_time": "06:00",
            "close_time": "23:00",
            "rating": 4.9,
            "banner_url": "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=800",
            "dishes": [
                ("Phở Bò Tái Lăn Đặc Biệt", "Thịt bò thăn xào tỏi thơm nồng trên chảo gang, nước ninh xương 18 giờ", 65000.0, "soup"),
                ("Phở Bò Chín Nạm Gầu Nước Trong", "Nạm gầu giòn sần sật, nước dùng thanh ngọt tự nhiên không mì chính", 62000.0, "soup"),
                ("Bún Thang Phố Cổ Hà Nội", "Trứng tráng chỉ, gà xé, giò lụa, nấm hương nước dùng thơm ngát", 68000.0, "cooking-pot"),
                ("Quẩy Giòn Hà Nội Nóng Hổi (Đĩa)", "Quẩy chiên vàng ruộm giòn tan, nhúng nước phở béo ngậy", 15000.0, "cookie"),
                ("Trà Đá Thảo Mộc Thanh Nhiệt", "Trà thảo mộc hoa cúc ủ lạnh giải nhiệt sảng khoái", 10000.0, "cup-soda"),
                ("Bún Bò Huế Đặc Biệt Thập Cẩm Giò Heo", "Nước dùng ruốc sả thơm nồng, bắp hoa, chả cua, móng giò heo mềm", 72000.0, "cooking-pot"),
                ("Bún Bò Tái Bắp Hoa Chả Cua", "Bắp hoa bò giòn sần sật kết hợp chả cua nguyên chất giã tay xứ Huế", 62000.0, "soup"),
                ("Bánh Bèo Chén Tôm Cháy Sa Tế (Khay 6 Chén)", "Bột gạo dẻo mịn rắc tôm cháy đỏ hồng, tóp mỡ da heo sốt mắm ớt", 38000.0, "utensils"),
                ("Nem Lụi Nướng Than Bọc Sả (4 Cây)", "Nem giò sống quấn đầu sả nướng vàng, chấm sốt đậu phộng gan bùi béo", 45000.0, "flame"),
                ("Nước Mơ Ngâm Chùa Hương Đá", "Mơ ngâm ủ đường phèn thanh chua kích thích vị giác", 22000.0, "cup-soda"),
            ],
        },
        {
            "id": "rest-com-tam-02",
            "owner_id": "demo-restaurant-002",
            "name": "Cơm Tấm Ba Ghiền - Sài Gòn 1985",
            "address": "84 Đặng Văn Ngữ, Phú Nhuận, TP.HCM",
            "latitude": 10.7931,
            "longitude": 106.6708,
            "category": "Cơm Tấm & Món Việt",
            "open_time": "06:30",
            "close_time": "22:30",
            "rating": 4.8,
            "banner_url": "https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?w=800",
            "dishes": [
                ("Cơm Tấm Sườn Bì Chả Trứng Đặc Biệt", "Miếng sườn cốt lết to bản ướp sả ớt nướng than hoa kèm chả trứng", 75000.0, "beef"),
                ("Cơm Sườn Cây Nướng Mật Ong Rừng", "Sườn cây nướng mềm róc xương, sốt mật ong bóng bẩy thơm lừng", 65000.0, "beef"),
                ("Cơm Đùi Gà Xối Mỡ Da Giòn", "Đùi gà góc tư chiên xối mỡ giòn rụm bên ngoài mọng nước bên trong", 58000.0, "drumstick"),
                ("Canh Khổ Qua Nhồi Thịt Thác Lác", "Khổ qua nhồi thịt băm và cá thác lác dẻo dai hầm xương ngọt lịm", 25000.0, "soup"),
                ("Trà Tắc Xí Muội Mát Lạnh", "Chua ngọt mặn mà đậm đà vị xí muội giải nhiệt sau bữa trưa", 18000.0, "cup-soda"),
            ],
        },
        {
            "id": "rest-highlands-04",
            "owner_id": "demo-restaurant-003",
            "name": "Katinat & Cà Phê Thủ Công Sài Gòn",
            "address": "92 Đồng Khởi, Quận 1, TP.HCM",
            "latitude": 10.7756,
            "longitude": 106.7034,
            "category": "Trà Sữa & Cà Phê",
            "open_time": "07:00",
            "close_time": "23:30",
            "rating": 4.9,
            "banner_url": "https://images.unsplash.com/photo-1558857563-b37df2dd4364?w=800",
            "dishes": [
                ("Trà Sữa Chôm Chôm Nướng Kem Phô Mai", "Kem phô mai béo ngậy nướng cháy mặt trên nền trà sữa ô long đậm vị", 55000.0, "cup-soda"),
                ("Cà Phê Sữa Đá Sài Gòn Pha Phin", "Robusta Buôn Ma Thuột rang mộc pha phin, sữa đặc ngọt dịu đậm đà", 35000.0, "coffee"),
                ("Trà Đào Hồng Đài Hạt Chia", "Hồng trà ủ lạnh thơm thanh, đào miếng giòn và hạt chia bổ dưỡng", 48000.0, "cup-soda"),
                ("Bánh Croissant Bơ Tỏi Phô Mai Nóng", "Bánh sừng bò ngàn lớp nướng nóng giòn quyện sốt bơ tỏi thơm lừng", 42000.0, "cake"),
                ("Espresso Macchiato Đá Xay Caramel", "Cà phê đậm vị kết hợp sốt caramel muối bồng bềnh béo mịn", 52000.0, "coffee"),
            ],
        },
        {
            "id": "rest-green-healthy-06",
            "owner_id": "demo-restaurant-004",
            "name": "Green Bowl & Crispy Kitchen",
            "address": "45 Thảo Điền, TP. Thủ Đức, TP.HCM",
            "latitude": 10.8045,
            "longitude": 106.7336,
            "category": "Healthy & Burger",
            "open_time": "08:00",
            "close_time": "22:30",
            "rating": 4.8,
            "banner_url": "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=800",
            "dishes": [
                ("Burger Bò Phô Mai Khổng Lồ 2 Tầng", "2 lát bò Úc nướng lửa hồng, 2 lát phô mai Cheddar tan chảy, sốt BBQ khói", 79000.0, "sandwich"),
                ("Gà Rán Cay Giòn Rụm Sốt Mật Ong Tỏi (2 Miếng)", "Gà tươi tẩm bột 11 gia vị chiên giòn tan rắc mè rang thơm nức", 68000.0, "drumstick"),
                ("Burger Gà Giòn Cay Sốt Mayo Tỏi Ớt", "Ức gà phi lê chiên giòn kẹp rau xà lách tươi, dưa chuột muối giòn", 59000.0, "sandwich"),
                ("Khoai Tây Chiên Lắc Phô Mai Rong Biển", "Khoai tây cọng Bỉ chiên vàng ươm lắc ngập bột phô mai mặn béo", 39000.0, "cookie"),
                ("Coca-Cola Tươi Ly Khổng Lồ Kèm Chanh Đá", "Nước ngọt có ga ướp lạnh đánh tan dầu mỡ sảng khoái", 20000.0, "cup-soda"),
                ("Salad Ức Gà Nướng Sốt Mè Rang Nhật Bản", "Ức gà thảo mộc xé sợi, xà lách xoăn, cà chua bi, trứng luộc và mè rang", 65000.0, "salad"),
                ("Bún Gạo Lứt Trộn Nấm Đùi Gà & Đậu Hũ Non", "Bún lứt dai giòn sốt xì dầu tỏi ớt, nấm kho tiêu và đậu non chiên vàng", 55000.0, "leaf"),
                ("Poke Bowl Cá Hồi Tươi Bơ Sáp & Trứng Tôm", "Cá hồi Na Uy sốt Ponzu mè, bơ sáp Đắk Lắk trên nền cơm gạo lứt", 89000.0, "fish"),
                ("Nước Ép Cần Tây Táo Xanh Detox Giữ Dáng", "Ép lạnh nguyên chất 100% không thêm đường thanh lọc cơ thể", 42000.0, "apple"),
                ("Sữa Hạt Hạnh Nhân Yến Mạch Dưỡng Nhan", "Sữa hạt organic nấu mới mỗi ngày giàu vitamin E và chất xơ hòa tan", 38000.0, "heart-pulse"),
            ],
        },
    ]

    for r_data in seeds:
        existing_rest = await rest_repo.get_by_id(r_data["id"])
        if existing_rest is None:
            restaurant = Restaurant(
                id=r_data["id"],
                owner_id=r_data["owner_id"],
                name=r_data["name"],
                address=r_data["address"],
                latitude=r_data["latitude"],
                longitude=r_data["longitude"],
                category=r_data["category"],
                open_time=r_data["open_time"],
                close_time=r_data["close_time"],
                rating=r_data["rating"],
                banner_url=r_data["banner_url"],
                is_open=True,
            )
            await rest_repo.save(restaurant)
        else:
            existing_rest.owner_id = r_data["owner_id"]
            existing_rest.name = r_data["name"]
            existing_rest.address = r_data["address"]
            existing_rest.latitude = r_data["latitude"]
            existing_rest.longitude = r_data["longitude"]
            existing_rest.category = r_data["category"]
            existing_rest.open_time = r_data["open_time"]
            existing_rest.close_time = r_data["close_time"]
            existing_rest.rating = r_data["rating"]
            existing_rest.banner_url = r_data["banner_url"]
            await rest_repo.save(existing_rest)

        for idx, d_data in enumerate(r_data["dishes"], start=1):
            d_name, d_desc, d_price, d_cat = d_data[0], d_data[1], d_data[2], d_data[3]
            res = await session.execute(select(MenuItem).where(MenuItem.name == d_name).limit(1))
            existing_item = res.scalar_one_or_none()
            if existing_item is not None:
                if existing_item.restaurant_id != r_data["id"]:
                    await session.execute(
                        update(MenuItem)
                        .where(MenuItem.id == existing_item.id)
                        .values(restaurant_id=r_data["id"])
                    )
            else:
                candidate_id = f"{r_data['id']}-item-{idx:02d}"
                by_id = await menu_repo.get_by_id(candidate_id)
                if by_id is None:
                    menu_item = MenuItem(
                        id=candidate_id,
                        restaurant_id=r_data["id"],
                        name=d_name,
                        description=d_desc,
                        price=d_price,
                        category=d_cat,
                        is_available=True,
                    )
                    await menu_repo.save(menu_item)
                elif by_id.restaurant_id != r_data["id"]:
                    by_id.restaurant_id = r_data["id"]
                    await menu_repo.save(by_id)

    await session.commit()
    logger.info("Seeded 4 distinct Vietnamese partner restaurants and 30 authentic menu items.")
