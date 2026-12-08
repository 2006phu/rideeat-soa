"""FastAPI REST & WebSocket Routes for Food Service (Port 8004)."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query, Request, WebSocket, WebSocketDisconnect, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import FOOD_DELIVERY_MARKET_REFERENCE, get_food_delivery_bounds_payload
from app.repositories import (
    FoodDeliveryPricingRepository,
    FoodOrderRepository,
    MenuItemRepository,
    RestaurantRepository,
)
from app.schemas import (
    AssignDriverRequest,
    CancelFoodOrderRequest,
    CartAddItemRequest,
    CreateFoodOrderRequest,
    CreateMenuItemRequest,
    CreateRestaurantRequest,
    FoodAIRecommendRequest,
    FoodDeliveryPricingResponse,
    FoodOrderResponse,
    MenuItemResponse,
    RestaurantResponse,
    ToggleRestaurantOpenRequest,
    UpdateFoodDeliveryPricingRequest,
    UpdateMenuItemRequest,
)
from app.service import FoodApplicationService
from services.common.exceptions import ForbiddenAccessException
from services.common.security.firebase_auth import (
    CurrentUser,
    RequireRole,
    UserRole,
    get_current_user,
    resolve_driver_vehicle_category,
)

router = APIRouter(tags=["Food & Restaurants"])


async def get_db_session(request: Request):
    """Yield an AsyncSession from the app state's DatabaseManager."""
    db_manager = request.app.state.db_manager
    async for session in db_manager.get_session():
        yield session


def get_food_service(
    request: Request,
    session: AsyncSession = Depends(get_db_session),
) -> FoodApplicationService:
    """Constructor Dependency Injection factory for FoodApplicationService."""
    return FoodApplicationService(
        order_repository=FoodOrderRepository(session=session),
        restaurant_repository=RestaurantRepository(session=session),
        menu_repository=MenuItemRepository(session=session),
        cache_provider=request.app.state.redis_manager,
        cart_manager=request.app.state.cart_manager,
        event_publisher=request.app.state.event_bus,
        promo_client=request.app.state.promo_client,
        ws_manager=request.app.state.ws_manager,
        ai_recommender=request.app.state.ai_recommender,
        auto_dispatcher=getattr(request.app.state, "auto_dispatcher", None),
        payment_client=getattr(request.app.state, "payment_client", None),
        delivery_pricing_repo=FoodDeliveryPricingRepository(session=session),
    )


def _serialize_delivery_pricing(row: Any) -> FoodDeliveryPricingResponse:
    model = FoodDeliveryPricingResponse.model_validate(row)
    model.bounds = get_food_delivery_bounds_payload()
    model.market_reference = FOOD_DELIVERY_MARKET_REFERENCE
    return model


def _delivery_cache_payload(row: Any) -> Dict[str, Any]:
    return {
        "base_delivery_fee": row.base_delivery_fee,
        "base_distance_km": row.base_distance_km,
        "per_km_rate": row.per_km_rate,
        "min_delivery_fee": row.min_delivery_fee,
        "max_delivery_fee": row.max_delivery_fee,
        "small_order_threshold": row.small_order_threshold,
        "small_order_fee": row.small_order_fee,
        "peak_weather_surcharge": row.peak_weather_surcharge,
    }


@router.get("/api/food/pricing/delivery", response_model=FoodDeliveryPricingResponse)
async def get_food_delivery_pricing(
    session: AsyncSession = Depends(get_db_session),
) -> FoodDeliveryPricingResponse:
    """Return PostgreSQL-backed food delivery fee config & Vietnam market Min-Max bounds."""
    repo = FoodDeliveryPricingRepository(session=session)
    row = await repo.get_or_seed_default()
    return _serialize_delivery_pricing(row)


@router.put("/api/food/pricing/delivery", response_model=FoodDeliveryPricingResponse)
async def update_food_delivery_pricing(
    payload: UpdateFoodDeliveryPricingRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
) -> FoodDeliveryPricingResponse:
    """Update food delivery base pricing in PostgreSQL with VN market bounds (Admin RBAC)."""
    repo = FoodDeliveryPricingRepository(session=session)
    row = await repo.update_config(
        updates=payload.model_dump(exclude_unset=True),
        updated_by=_admin.uid,
    )
    redis_manager = getattr(request.app.state, "redis_manager", None)
    if redis_manager is not None:
        try:
            await redis_manager.set_json(
                "food:pricing:delivery",
                _delivery_cache_payload(row),
                ttl_seconds=0,
            )
        except Exception:
            pass
    return _serialize_delivery_pricing(row)


@router.post("/api/food/pricing/delivery/reset", response_model=FoodDeliveryPricingResponse)
async def reset_food_delivery_pricing(
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
) -> FoodDeliveryPricingResponse:
    """Reset food delivery fee configuration to Vietnam market defaults (Admin RBAC)."""
    repo = FoodDeliveryPricingRepository(session=session)
    row = await repo.reset_default(updated_by=_admin.uid)
    redis_manager = getattr(request.app.state, "redis_manager", None)
    if redis_manager is not None:
        try:
            await redis_manager.set_json(
                "food:pricing:delivery",
                _delivery_cache_payload(row),
                ttl_seconds=0,
            )
        except Exception:
            pass
    return _serialize_delivery_pricing(row)


# --- Restaurant & Menu Endpoints ---


@router.get("/api/food/restaurants", response_model=List[RestaurantResponse])
async def list_restaurants(
    category: Optional[str] = Query(default=None),
    only_open: bool = Query(default=False),
    search: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None, ge=-90.0, le=90.0),
    lng: Optional[float] = Query(default=None, ge=-180.0, le=180.0),
    max_distance_km: Optional[float] = Query(default=None, gt=0.0, le=100.0),
    service: FoodApplicationService = Depends(get_food_service),
) -> List[RestaurantResponse]:
    """List partner restaurants with optional search, Haversine distance calculation, radius filter, and sorting."""
    restaurants = await service.list_restaurants(
        category=category,
        only_open=only_open,
        search=search,
    )
    from services.common.cache.redis_client import RedisManager

    results: List[RestaurantResponse] = []
    for r in restaurants:
        dto = RestaurantResponse.model_validate(r)
        if lat is not None and lng is not None:
            dist = round(RedisManager.haversine_km(lat, lng, r.latitude, r.longitude), 1)
            if max_distance_km is not None and dist > max_distance_km:
                continue
            dto.distance_km = dist
        results.append(dto)

    if lat is not None and lng is not None:
        results.sort(key=lambda item: (item.distance_km if item.distance_km is not None else 9999.0, -item.rating))
    return results


@router.post(
    "/api/food/restaurants",
    response_model=RestaurantResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_restaurant(
    payload: CreateRestaurantRequest,
    current_user: CurrentUser = Depends(RequireRole(UserRole.RESTAURANT, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> RestaurantResponse:
    """Register a new partner restaurant (Admin may specify owner_id)."""
    target_owner_id = current_user.uid
    if payload.owner_id and payload.owner_id.strip() != current_user.uid:
        if current_user.role != UserRole.ADMIN:
            raise ForbiddenAccessException("Only Admin can assign a restaurant to another owner.")
        target_owner_id = payload.owner_id.strip()
    restaurant = await service.create_restaurant(owner_id=target_owner_id, req=payload)
    return RestaurantResponse.model_validate(restaurant)


@router.get("/api/food/restaurants/{restaurant_id}", response_model=RestaurantResponse)
async def get_restaurant(
    restaurant_id: str,
    service: FoodApplicationService = Depends(get_food_service),
) -> RestaurantResponse:
    """Retrieve details of a specific restaurant."""
    restaurant = await service.get_restaurant(restaurant_id)
    return RestaurantResponse.model_validate(restaurant)


@router.patch("/api/food/restaurants/{restaurant_id}/open", response_model=RestaurantResponse)
async def toggle_restaurant_open(
    restaurant_id: str,
    payload: ToggleRestaurantOpenRequest,
    current_user: CurrentUser = Depends(RequireRole(UserRole.RESTAURANT, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> RestaurantResponse:
    """Toggle open/closed state of a restaurant (requires owner or admin)."""
    rest = await service.get_restaurant(restaurant_id)
    if current_user.role != UserRole.ADMIN and rest.owner_id and rest.owner_id != current_user.uid:
        raise ForbiddenAccessException("Only the restaurant owner or admin can toggle open state.")
    restaurant = await service.toggle_restaurant_open(restaurant_id, payload.is_open)
    return RestaurantResponse.model_validate(restaurant)


@router.get("/api/food/restaurants/{restaurant_id}/menu")
async def get_restaurant_menu(
    restaurant_id: str,
    service: FoodApplicationService = Depends(get_food_service),
) -> List[Dict[str, Any]]:
    """Retrieve a restaurant's menu (cached in Redis for fast reads)."""
    return await service.get_restaurant_menu(restaurant_id)


@router.post(
    "/api/food/restaurants/{restaurant_id}/menu",
    response_model=MenuItemResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_menu_item(
    restaurant_id: str,
    payload: CreateMenuItemRequest,
    current_user: CurrentUser = Depends(RequireRole(UserRole.RESTAURANT, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> MenuItemResponse:
    """Add a new dish/beverage to a restaurant's menu and invalidate Redis menu cache."""
    rest = await service.get_restaurant(restaurant_id)
    if current_user.role != UserRole.ADMIN and rest.owner_id and rest.owner_id != current_user.uid:
        raise ForbiddenAccessException("Only the restaurant owner or admin can add menu items.")
    item = await service.add_menu_item(restaurant_id, payload)
    return MenuItemResponse.model_validate(item)


@router.patch(
    "/api/food/restaurants/{restaurant_id}/menu/{item_id}",
    response_model=MenuItemResponse,
)
async def update_menu_item(
    restaurant_id: str,
    item_id: str,
    payload: UpdateMenuItemRequest,
    current_user: CurrentUser = Depends(RequireRole(UserRole.RESTAURANT, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> MenuItemResponse:
    """Update dish price or availability and invalidate Redis menu cache."""
    rest = await service.get_restaurant(restaurant_id)
    if current_user.role != UserRole.ADMIN and rest.owner_id and rest.owner_id != current_user.uid:
        raise ForbiddenAccessException("Only the restaurant owner or admin can update menu items.")
    item = await service.update_menu_item(restaurant_id, item_id, payload)
    return MenuItemResponse.model_validate(item)


# --- Redis Shopping Cart Endpoints ---


@router.get("/api/food/cart")
async def get_cart(
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """Retrieve the authenticated user's Redis shopping cart."""
    return await service.get_user_cart(current_user.uid)


@router.post("/api/food/cart")
async def add_item_to_cart(
    payload: CartAddItemRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """Add or increment a menu item in the user's Redis shopping cart (30-min TTL)."""
    return await service.add_to_cart(current_user.uid, payload)


@router.delete("/api/food/cart/items/{menu_item_id}")
async def remove_item_from_cart(
    menu_item_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """Remove a specific menu item from the user's cart."""
    return await service.remove_from_cart(current_user.uid, menu_item_id)


@router.delete("/api/food/cart")
async def clear_cart(
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """Clear all items from the user's Redis shopping cart."""
    return await service.clear_user_cart(current_user.uid)


# --- Food Order Lifecycle Endpoints ---


@router.post(
    "/api/food/orders",
    response_model=FoodOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_food_order(
    payload: CreateFoodOrderRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Place a new food delivery order from cart or explicit items."""
    order = await service.create_order(customer_id=current_user.uid, req=payload)
    return FoodOrderResponse.model_validate(order)


@router.get("/api/food/admin/stats")
async def get_food_admin_stats(
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """Return daily & weekly food order counts and revenue (Admin RBAC)."""
    return await service.get_admin_stats()


@router.get("/api/food/merchant/stats")
async def get_merchant_food_stats(
    restaurant_id: Optional[str] = Query(default=None),
    current_user: CurrentUser = Depends(RequireRole(UserRole.RESTAURANT, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """Return real today & all-time revenue and order counts for the authenticated restaurant owner."""
    return await service.get_merchant_stats(
        owner_id=current_user.uid,
        role=current_user.role.value,
        restaurant_id=restaurant_id,
    )


@router.get("/api/food/driver/stats")
async def get_driver_food_stats(
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """Return real today & all-time food delivery earnings and counts for the authenticated driver."""
    return await service.get_driver_stats(driver_id=current_user.uid)


async def _get_owned_restaurant_ids(service: FoodApplicationService, owner_id: str) -> List[str]:
    if hasattr(service, "list_owned_restaurant_ids"):
        return await service.list_owned_restaurant_ids(owner_id)
    if getattr(service, "_restaurant_repo", None) is not None:
        return await service._restaurant_repo.list_ids_by_owner(owner_id)
    return []


@router.get("/api/food/orders", response_model=List[FoodOrderResponse])
async def list_food_orders(
    restaurant_id: Optional[str] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> List[FoodOrderResponse]:
    """List food orders strictly scoped to the caller's role and restaurant ownership."""
    if current_user.role == UserRole.RESTAURANT and restaurant_id:
        owned_ids = await _get_owned_restaurant_ids(service, current_user.uid)
        if restaurant_id not in owned_ids:
            raise ForbiddenAccessException("Quán không có quyền xem đơn hàng của cửa hàng khác.")
    elif current_user.role not in (UserRole.ADMIN, UserRole.RESTAURANT) and restaurant_id:
        raise ForbiddenAccessException("Bạn không có quyền truy vấn toàn bộ đơn của nhà hàng này.")
    orders = await service.list_orders_for_user(
        user_id=current_user.uid,
        role=current_user.role.value,
        restaurant_id=restaurant_id,
        skip=skip,
        limit=limit,
    )
    return [FoodOrderResponse.model_validate(o) for o in orders]


async def _ensure_food_delivery_eligible(current_user: CurrentUser) -> None:
    """Enforce that only Motorbike drivers (or Admin) can view/accept/deliver food orders."""
    if current_user.role == UserRole.ADMIN:
        return
    vehicle_cat = await resolve_driver_vehicle_category(current_user.uid, current_user)
    if vehicle_cat == "CAR":
        raise ForbiddenAccessException(
            "Tài xế ô tô chỉ được nhận cuốc chở khách bằng ô tô, không được phép nhận đơn giao đồ ăn."
        )


@router.get("/api/food/orders/available", response_model=List[FoodOrderResponse])
async def list_available_food_orders(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> List[FoodOrderResponse]:
    """List food orders ready for motorbike driver acceptance."""
    await _ensure_food_delivery_eligible(current_user)
    orders = await service.list_available_orders(skip=skip, limit=limit)
    return [FoodOrderResponse.model_validate(o) for o in orders]


@router.get("/api/food/orders/{order_id}", response_model=FoodOrderResponse)
async def get_food_order(
    order_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Retrieve a specific food order by ID with strict ownership & tenant isolation."""
    order = await service.get_order(order_id, retry_auto_dispatch=True)
    if current_user.role == UserRole.RESTAURANT:
        owned_ids = await _get_owned_restaurant_ids(service, current_user.uid)
        if order.restaurant_id not in owned_ids:
            raise ForbiddenAccessException("Quán không có quyền xem đơn hàng của cửa hàng khác.")
    elif current_user.role == UserRole.CUSTOMER and order.customer_id != current_user.uid:
        raise ForbiddenAccessException("Bạn chỉ được phép xem đơn hàng của chính mình.")
    elif current_user.role == UserRole.DRIVER:
        is_unassigned_open = order.driver_id is None and order.status in ("pending", "confirmed", "preparing")
        if order.driver_id != current_user.uid and not is_unassigned_open:
            raise ForbiddenAccessException("Tài xế chỉ được xem đơn hàng được giao cho mình.")
    return FoodOrderResponse.model_validate(order)


@router.post("/api/food/orders/{order_id}/confirm", response_model=FoodOrderResponse)
async def confirm_food_order(
    order_id: str,
    current_user: CurrentUser = Depends(RequireRole(UserRole.RESTAURANT, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Restaurant confirms a pending food order and publishes 'order.confirmed'."""
    if current_user.role == UserRole.RESTAURANT:
        existing = await service.get_order(order_id)
        owned_ids = await _get_owned_restaurant_ids(service, current_user.uid)
        if existing.restaurant_id not in owned_ids:
            raise ForbiddenAccessException("Quán chỉ được phép xác nhận đơn thuộc cửa hàng của mình.")
    order = await service.confirm_order(order_id)
    return FoodOrderResponse.model_validate(order)


@router.post("/api/food/orders/{order_id}/prepare", response_model=FoodOrderResponse)
async def prepare_food_order(
    order_id: str,
    current_user: CurrentUser = Depends(RequireRole(UserRole.RESTAURANT, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Restaurant marks food order as ready for driver pickup ('preparing')."""
    if current_user.role == UserRole.RESTAURANT:
        existing = await service.get_order(order_id)
        owned_ids = await _get_owned_restaurant_ids(service, current_user.uid)
        if existing.restaurant_id not in owned_ids:
            raise ForbiddenAccessException("Quán chỉ được phép chế biến đơn thuộc cửa hàng của mình.")
    order = await service.prepare_order(order_id)
    return FoodOrderResponse.model_validate(order)


@router.post("/api/food/orders/{order_id}/assign-driver", response_model=FoodOrderResponse)
async def assign_driver_to_order(
    order_id: str,
    payload: Optional[AssignDriverRequest] = None,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Assign motorbike delivery driver concurrently or start delivering if preparing."""
    await _ensure_food_delivery_eligible(current_user)
    if current_user.role == UserRole.ADMIN and payload and payload.driver_id:
        driver_id = payload.driver_id
    else:
        driver_id = current_user.uid
    order = await service.assign_driver(order_id=order_id, driver_id=driver_id)
    return FoodOrderResponse.model_validate(order)


@router.post("/api/food/orders/{order_id}/pickup", response_model=FoodOrderResponse)
async def pickup_food_order(
    order_id: str,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Motorbike driver picks up prepared order from restaurant and transitions to 'delivering'."""
    await _ensure_food_delivery_eligible(current_user)
    order = await service.pickup_order(order_id=order_id, driver_id=current_user.uid)
    return FoodOrderResponse.model_validate(order)


@router.post("/api/food/orders/{order_id}/complete", response_model=FoodOrderResponse)
async def complete_food_order(
    order_id: str,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Complete food delivery and publish 'order.completed'."""
    existing = await service.get_order(order_id)
    if current_user.role != UserRole.ADMIN and existing.driver_id != current_user.uid:
        raise ForbiddenAccessException("Only the assigned delivery driver can complete this order.")
    order = await service.complete_order(order_id)
    return FoodOrderResponse.model_validate(order)


@router.post("/api/food/orders/{order_id}/cancel", response_model=FoodOrderResponse)
async def cancel_food_order(
    order_id: str,
    payload: Optional[CancelFoodOrderRequest] = None,
    current_user: CurrentUser = Depends(get_current_user),
    service: FoodApplicationService = Depends(get_food_service),
) -> FoodOrderResponse:
    """Cancel a food order (customer/restaurant/admin) or reject & auto-reassign when called by assigned driver."""
    existing = await service.get_order(order_id)
    if current_user.role == UserRole.RESTAURANT:
        owned_ids = await _get_owned_restaurant_ids(service, current_user.uid)
        if existing.restaurant_id not in owned_ids:
            raise ForbiddenAccessException("Quán chỉ được phép hủy đơn thuộc cửa hàng của mình.")
    elif (
        current_user.role != UserRole.ADMIN
        and existing.customer_id != current_user.uid
        and existing.driver_id != current_user.uid
    ):
        raise ForbiddenAccessException("Only the customer, restaurant, or assigned driver can cancel this order.")
    reason = payload.reason if payload else "Cancelled by customer"
    if current_user.role == UserRole.DRIVER and existing.driver_id == current_user.uid:
        order = await service.reject_and_reassign_driver(
            order_id=order_id,
            rejecting_driver_id=current_user.uid,
            reason=reason,
        )
        return FoodOrderResponse.model_validate(order)
    by_customer = current_user.role == UserRole.CUSTOMER
    order = await service.cancel_order(order_id=order_id, reason=reason, by_customer=by_customer)
    return FoodOrderResponse.model_validate(order)


# --- AI Culinary Recommendation & WebSocket Endpoints ---


@router.post("/api/food/ai-recommend")
async def recommend_food_ai(
    payload: FoodAIRecommendRequest,
    service: FoodApplicationService = Depends(get_food_service),
) -> Dict[str, Any]:
    """AI-powered dish & restaurant recommendation based on mood, weather, and budget."""
    return await service.get_ai_recommendation(
        mood=payload.mood,
        weather=payload.weather,
        budget_vnd=payload.budget_vnd,
    )


MENU_STOCK_WS_ROOM = "menu-stock"


@router.websocket("/ws/orders/menu-stock")
async def menu_stock_websocket(websocket: WebSocket) -> None:
    """Real-time WebSocket stream pushing menu availability and restaurant open/close updates."""
    ws_manager = websocket.app.state.ws_manager
    await ws_manager.connect(MENU_STOCK_WS_ROOM, websocket)
    try:
        await websocket.send_json({"event": "ws.connected", "channel": MENU_STOCK_WS_ROOM})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect(MENU_STOCK_WS_ROOM, websocket)
    except Exception:
        ws_manager.disconnect(MENU_STOCK_WS_ROOM, websocket)


@router.websocket("/ws/orders/{order_id}")
async def order_tracking_websocket(websocket: WebSocket, order_id: str) -> None:
    """Real-time WebSocket stream for FoodOrder status transitions and delivery updates."""
    ws_manager = websocket.app.state.ws_manager
    await ws_manager.connect(order_id, websocket)
    try:
        await websocket.send_json({"event": "ws.connected", "order_id": order_id})
        while True:
            msg = await websocket.receive_json()
            if isinstance(msg, dict):
                await ws_manager.broadcast_to_order(
                    order_id=order_id,
                    payload={"event": "order.live_update", "order_id": order_id, "data": msg},
                )
    except WebSocketDisconnect:
        ws_manager.disconnect(order_id, websocket)
    except Exception:
        ws_manager.disconnect(order_id, websocket)
