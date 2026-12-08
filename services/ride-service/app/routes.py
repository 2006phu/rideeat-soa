"""FastAPI REST & WebSocket Routes for Ride Service."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query, Request, WebSocket, WebSocketDisconnect, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import RideStatus
from app.pricing_strategy import RidePricingFactory
from app.repositories import RideRepository, VehiclePricingRepository
from app.schemas import (
    AcceptRideRequest,
    CancelRideRequest,
    CreateRideMessageRequest,
    CreateRideRequest,
    RideAISupportRequest,
    RideEstimateRequest,
    RideEstimateResponse,
    RideMessageResponse,
    RideResponse,
    SharedRideTrackingResponse,
    StartRideRequest,
    UpdateCustomerLocationRequest,
    UpdateRideLocationRequest,
    UpdateVehiclePricingRequest,
    VehiclePricingConfigResponse,
    WeatherSnapshotResponse,
)
from app.service import RideApplicationService
from services.common.exceptions import ForbiddenAccessException
from services.common.security.firebase_auth import (
    CurrentUser,
    RequireRole,
    UserRole,
    get_current_user,
    get_optional_current_user,
    normalize_vehicle_category,
    resolve_driver_vehicle_category,
)

router = APIRouter(tags=["Rides"])


async def get_db_session(request: Request):
    """Yield an AsyncSession from the app state's DatabaseManager."""
    db_manager = request.app.state.db_manager
    async for session in db_manager.get_session():
        yield session


def get_ride_service(
    request: Request,
    session: AsyncSession = Depends(get_db_session),
) -> RideApplicationService:
    """Constructor Dependency Injection factory for RideApplicationService."""
    repository = RideRepository(session=session)
    pricing_repo = VehiclePricingRepository(session=session)
    return RideApplicationService(
        repository=repository,
        event_publisher=request.app.state.event_bus,
        map_client=request.app.state.map_client,
        promo_client=request.app.state.promo_client,
        ws_manager=request.app.state.ws_manager,
        ai_assistant=request.app.state.ai_assistant,
        weather_service=getattr(request.app.state, "weather_service", None),
        auto_dispatcher=getattr(request.app.state, "auto_dispatcher", None),
        payment_client=getattr(request.app.state, "payment_client", None),
        pricing_repo=pricing_repo,
    )


@router.get("/api/rides/weather", response_model=WeatherSnapshotResponse)
async def get_area_weather(
    lat: float = Query(default=10.7726, ge=-90.0, le=90.0),
    lng: float = Query(default=106.6980, ge=-180.0, le=180.0),
    force_refresh: bool = Query(default=False),
    service: RideApplicationService = Depends(get_ride_service),
) -> WeatherSnapshotResponse:
    """Return wide-area WeatherAPI current weather cached for 30 minutes in Redis."""
    snapshot = await service.get_area_weather(lat=lat, lng=lng, force_refresh=force_refresh)
    return WeatherSnapshotResponse.model_validate(snapshot)


@router.post("/api/rides/estimate", response_model=RideEstimateResponse)
async def estimate_ride_fare(
    payload: RideEstimateRequest,
    service: RideApplicationService = Depends(get_ride_service),
) -> RideEstimateResponse:
    """Calculate polymorphic fare estimates across Motorbike, Car 4, and Car 7 strategies."""
    return await service.estimate_fare(payload)


def _serialize_vehicle_pricing(row: Any) -> VehiclePricingConfigResponse:
    bounds = RidePricingFactory.get_bounds_for(row.vehicle_type)
    model = VehiclePricingConfigResponse.model_validate(row)
    model.bounds = bounds
    model.market_reference = bounds.get("market_reference")
    return model


@router.get("/api/rides/pricing", response_model=List[VehiclePricingConfigResponse])
async def get_ride_pricing_configs(
    session: AsyncSession = Depends(get_db_session),
) -> List[VehiclePricingConfigResponse]:
    """Return active base fare, per-km, per-minute, min-fare, max-surge & VN bounds persisted in PostgreSQL."""
    pricing_repo = VehiclePricingRepository(session=session)
    rows = await pricing_repo.seed_defaults()
    overrides = {
        r.vehicle_type: {
            "base_fare": r.base_fare,
            "per_km_rate": r.per_km_rate,
            "per_minute_rate": r.per_minute_rate,
            "min_fare": getattr(r, "min_fare", r.base_fare),
            "max_surge_multiplier": getattr(r, "max_surge_multiplier", 2.5),
        }
        for r in rows
    }
    RidePricingFactory.load_overrides(overrides)
    return [_serialize_vehicle_pricing(r) for r in rows]


@router.post("/api/rides/pricing/reset", response_model=List[VehiclePricingConfigResponse])
async def reset_ride_pricing_configs(
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
) -> List[VehiclePricingConfigResponse]:
    """Reset all 4 vehicle types to Vietnam market standard base fares in PostgreSQL (Admin RBAC)."""
    pricing_repo = VehiclePricingRepository(session=session)
    rows = await pricing_repo.reset_defaults(updated_by=_admin.uid)
    overrides = {
        r.vehicle_type: {
            "base_fare": r.base_fare,
            "per_km_rate": r.per_km_rate,
            "per_minute_rate": r.per_minute_rate,
            "min_fare": r.min_fare,
            "max_surge_multiplier": r.max_surge_multiplier,
        }
        for r in rows
    }
    RidePricingFactory.load_overrides(overrides)
    redis_manager = getattr(request.app.state, "redis_manager", None)
    if redis_manager is not None:
        try:
            await redis_manager.set_json("ride:pricing:config", RidePricingFactory._OVERRIDES, ttl_seconds=0)
        except Exception as exc:
            import logging

            logging.getLogger(__name__).warning(f"Non-fatal Redis pricing reset sync error: {exc}")
    return [_serialize_vehicle_pricing(r) for r in rows]


@router.put("/api/rides/pricing/{vehicle_type}", response_model=VehiclePricingConfigResponse)
async def update_ride_pricing_config(
    vehicle_type: str,
    payload: UpdateVehiclePricingRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
) -> VehiclePricingConfigResponse:
    """Validate VN market Min-Max bounds, persist in PostgreSQL (Admin RBAC), and refresh Redis cache."""
    canonical = RidePricingFactory.canonicalize_vehicle_type(vehicle_type)
    spec = RidePricingFactory.PRICING_BOUNDS[canonical]
    strategy_cls = RidePricingFactory._STRATEGY_REGISTRY[canonical]
    default_strat = strategy_cls()
    pricing_repo = VehiclePricingRepository(session=session)
    await pricing_repo.seed_defaults()
    existing_cfg = await pricing_repo.get_by_vehicle_type(canonical)
    base_val = payload.base_fare if payload.base_fare is not None else (existing_cfg.base_fare if existing_cfg else default_strat.base_fare)
    km_val = payload.per_km_rate if payload.per_km_rate is not None else (existing_cfg.per_km_rate if existing_cfg else default_strat.per_km_rate)
    min_val = payload.per_minute_rate if payload.per_minute_rate is not None else (existing_cfg.per_minute_rate if existing_cfg else default_strat.per_minute_rate)
    if payload.min_fare is not None:
        min_fare_val = payload.min_fare
    else:
        existing_min = getattr(existing_cfg, "min_fare", base_val) if existing_cfg else base_val
        min_fare_val = max(float(existing_min), float(base_val), float(spec["min_fare"][0]))
    max_surge_val = payload.max_surge_multiplier if payload.max_surge_multiplier is not None else (getattr(existing_cfg, "max_surge_multiplier", 2.5) if existing_cfg else 2.5)

    RidePricingFactory.validate_pricing_bounds(
        vehicle_type=canonical,
        base_fare=base_val,
        per_km_rate=km_val,
        per_minute_rate=min_val,
        min_fare=min_fare_val,
        max_surge_multiplier=max_surge_val,
    )

    # Persist to PostgreSQL FIRST so failed DB writes do not pollute in-memory pricing
    saved_row = await pricing_repo.upsert_pricing(
        vehicle_type=canonical,
        base_fare=base_val,
        per_km_rate=km_val,
        per_minute_rate=min_val,
        min_fare=min_fare_val,
        max_surge_multiplier=max_surge_val,
        updated_by=_admin.uid,
    )
    RidePricingFactory.update_pricing_config(
        vehicle_type=canonical,
        base_fare=saved_row.base_fare,
        per_km_rate=saved_row.per_km_rate,
        per_minute_rate=saved_row.per_minute_rate,
        min_fare=saved_row.min_fare,
        max_surge_multiplier=saved_row.max_surge_multiplier,
    )
    redis_manager = getattr(request.app.state, "redis_manager", None)
    if redis_manager is not None:
        try:
            await redis_manager.set_json("ride:pricing:config", RidePricingFactory._OVERRIDES, ttl_seconds=0)
        except Exception as exc:
            import logging

            logging.getLogger(__name__).warning(f"Non-fatal Redis pricing sync error: {exc}")
    return _serialize_vehicle_pricing(saved_row)


@router.post(
    "/api/rides",
    response_model=RideResponse,
    status_code=status.HTTP_201_CREATED,
)
@router.post(
    "/api/rides/book",
    response_model=RideResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_ride(
    payload: CreateRideRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Create a new ride booking for the authenticated customer."""
    ride = await service.create_ride(customer_id=current_user.uid, req=payload)
    return RideResponse.model_validate(ride)


@router.get("/api/rides", response_model=List[RideResponse])
async def list_my_rides(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
    service: RideApplicationService = Depends(get_ride_service),
) -> List[RideResponse]:
    """List rides for the authenticated user (customer, driver, or admin)."""
    rides = await service.list_rides_for_user(
        user_id=current_user.uid,
        role=current_user.role.value,
        skip=skip,
        limit=limit,
    )
    return [RideResponse.model_validate(r) for r in rides]


@router.get("/api/rides/available", response_model=List[RideResponse])
async def list_available_rides(
    vehicle_type: Optional[str] = Query(default=None),
    current_user: Optional[CurrentUser] = Depends(get_optional_current_user),
    service: RideApplicationService = Depends(get_ride_service),
) -> List[RideResponse]:
    """List rides currently in 'searching' state awaiting driver acceptance (scoped by driver vehicle capability)."""
    vehicle_types_filter: Optional[List[str]] = None
    effective_vehicle_type = vehicle_type

    if current_user and current_user.role == UserRole.DRIVER:
        driver_cat = await resolve_driver_vehicle_category(current_user.uid, current_user)
        if driver_cat == "BIKE":
            if vehicle_type and normalize_vehicle_category(vehicle_type) != "BIKE":
                raise ForbiddenAccessException(
                    "Tài xế xe máy chỉ được phép xem và nhận cuốc xe máy."
                )
            vehicle_types_filter = ["motorbike"]
            effective_vehicle_type = None
        elif driver_cat == "CAR":
            if vehicle_type and normalize_vehicle_category(vehicle_type) != "CAR":
                raise ForbiddenAccessException(
                    "Tài xế ô tô chỉ được phép xem và nhận cuốc xe ô tô (4 chỗ, 7 chỗ, Luxury)."
                )
            vehicle_types_filter = ["car_4", "car_7", "luxury"] if not vehicle_type else None

    rides = await service.list_available_rides(
        vehicle_type=effective_vehicle_type,
        vehicle_types=vehicle_types_filter,
    )
    if current_user and current_user.role == UserRole.DRIVER:
        rides = [r for r in rides if r.driver_id != current_user.uid]
    return [RideResponse.model_validate(r) for r in rides]


@router.get("/api/rides/share/{token}", response_model=SharedRideTrackingResponse)
async def get_shared_ride_status(
    token: str,
    service: RideApplicationService = Depends(get_ride_service),
) -> SharedRideTrackingResponse:
    """Public endpoint allowing friends/family to view live ride progress via share_token."""
    ride = await service.get_ride_by_share_token(token)
    return SharedRideTrackingResponse(
        ride_id=ride.id,
        status=ride.status,
        vehicle_type=ride.vehicle_type,
        driver_id=ride.driver_id,
        pickup_address=ride.pickup_address,
        pickup_lat=ride.pickup_lat,
        pickup_lng=ride.pickup_lng,
        dropoff_address=ride.dropoff_address,
        dropoff_lat=ride.dropoff_lat,
        dropoff_lng=ride.dropoff_lng,
        current_lat=ride.current_lat,
        current_lng=ride.current_lng,
        distance_km=ride.distance_km,
        duration_minutes=ride.duration_minutes,
        updated_at=ride.updated_at,
    )


@router.post("/api/rides/ai-support")
async def ask_ride_ai_support(
    payload: RideAISupportRequest,
    service: RideApplicationService = Depends(get_ride_service),
) -> Dict[str, Any]:
    """AI-powered ride support and fare advisory endpoint."""
    return await service.ask_ai_support(
        question=payload.question,
        distance_km=payload.distance_km,
        duration_minutes=payload.duration_minutes,
        surge_multiplier=payload.surge_multiplier,
    )


@router.get("/api/rides/admin/stats")
async def get_ride_admin_stats(
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> Dict[str, Any]:
    """Return daily & weekly ride counts and revenue (Admin RBAC)."""
    return await service.get_admin_stats()


@router.get("/api/rides/driver/stats")
async def get_ride_driver_stats(
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> Dict[str, Any]:
    """Return real today & all-time ride earnings and completion counts for the authenticated driver."""
    return await service.get_driver_stats(driver_id=current_user.uid)


@router.get("/api/rides/{ride_id}", response_model=RideResponse)
async def get_ride_by_id(
    ride_id: str,
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Retrieve details of a specific ride by ID."""
    ride = await service.get_ride(ride_id, retry_auto_dispatch=True)
    return RideResponse.model_validate(ride)


@router.post("/api/rides/{ride_id}/accept", response_model=RideResponse)
async def accept_ride(
    ride_id: str,
    payload: Optional[AcceptRideRequest] = None,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Driver accepts an available ride (enforces role + Bike/Car vehicle capability restrictions)."""
    if current_user.role == UserRole.ADMIN and payload and payload.driver_id:
        driver_id = payload.driver_id
    else:
        driver_id = current_user.uid

    if current_user.role == UserRole.DRIVER:
        existing_ride = await service.get_ride(ride_id)
        driver_cat = await resolve_driver_vehicle_category(driver_id, current_user)
        ride_cat = normalize_vehicle_category(existing_ride.vehicle_type)
        if driver_cat == "BIKE" and ride_cat != "BIKE":
            raise ForbiddenAccessException(
                "Tài xế xe máy chỉ được nhận cuốc xe máy, không được phép nhận cuốc ô tô."
            )
        if driver_cat == "CAR" and ride_cat != "CAR":
            raise ForbiddenAccessException(
                "Tài xế ô tô chỉ được nhận cuốc chở khách ô tô, không được phép nhận cuốc xe máy."
            )

    ride = await service.accept_ride(
        ride_id=ride_id,
        driver_id=driver_id,
        driver_lat=payload.driver_lat if payload else None,
        driver_lng=payload.driver_lng if payload else None,
    )
    return RideResponse.model_validate(ride)


@router.post("/api/rides/{ride_id}/arrive", response_model=RideResponse)
async def arrive_ride(
    ride_id: str,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Mark driver arrival at pickup point (blocks scheduled rides until scheduled_at)."""
    existing = await service.get_ride(ride_id)
    if current_user.role != UserRole.ADMIN and existing.driver_id != current_user.uid:
        raise ForbiddenAccessException("Only the assigned driver can mark arrival for this ride.")
    ride = await service.arrive_ride(ride_id=ride_id)
    return RideResponse.model_validate(ride)


@router.post("/api/rides/{ride_id}/cancel-handover", response_model=RideResponse)
async def cancel_driver_handover(
    ride_id: str,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Allow the assigned driver to keep a scheduled ride by cancelling an active handover request."""
    existing = await service.get_ride(ride_id)
    if current_user.role != UserRole.ADMIN and existing.driver_id != current_user.uid:
        raise ForbiddenAccessException("Only the assigned driver can withdraw this handover request.")
    ride = await service.cancel_driver_handover(ride_id=ride_id)
    return RideResponse.model_validate(ride)


@router.post("/api/rides/{ride_id}/start", response_model=RideResponse)
async def start_ride(
    ride_id: str,
    payload: Optional[StartRideRequest] = None,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Start an accepted ride after verifying OTP or QR code."""
    existing = await service.get_ride(ride_id)
    if current_user.role != UserRole.ADMIN and existing.driver_id != current_user.uid:
        raise ForbiddenAccessException("Only the assigned driver can start this ride.")
    otp_code = payload.otp_code if payload else None
    ride = await service.start_ride(ride_id=ride_id, otp_code=otp_code)
    return RideResponse.model_validate(ride)


@router.post("/api/rides/{ride_id}/location")
async def update_ride_location(
    ride_id: str,
    payload: UpdateRideLocationRequest,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> Dict[str, Any]:
    """Update live GPS location of a ride and broadcast over WebSocket."""
    existing = await service.get_ride(ride_id)
    if current_user.role != UserRole.ADMIN and existing.driver_id != current_user.uid:
        raise ForbiddenAccessException("Only the assigned driver can update ride GPS coordinates.")
    return await service.update_ride_location(
        ride_id=ride_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        heading=payload.heading,
        speed_kmh=payload.speed_kmh,
    )


@router.post("/api/rides/{ride_id}/customer-location")
async def update_customer_location(
    ride_id: str,
    payload: UpdateCustomerLocationRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: RideApplicationService = Depends(get_ride_service),
) -> Dict[str, Any]:
    """Update live GPS location of the booking customer and broadcast over WebSocket."""
    existing = await service.get_ride(ride_id)
    if current_user.role != UserRole.ADMIN and existing.customer_id != current_user.uid:
        raise ForbiddenAccessException("Only the booking customer can update customer GPS coordinates.")
    return await service.update_customer_location(
        ride_id=ride_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )


@router.post("/api/rides/{ride_id}/complete", response_model=RideResponse)
async def complete_ride(
    ride_id: str,
    current_user: CurrentUser = Depends(RequireRole(UserRole.DRIVER, UserRole.ADMIN)),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Mark an in-progress ride as completed and emit Kafka 'ride.completed' event."""
    existing = await service.get_ride(ride_id)
    if current_user.role != UserRole.ADMIN and existing.driver_id != current_user.uid:
        raise ForbiddenAccessException("Only the assigned driver can complete this ride.")
    ride = await service.complete_ride(ride_id=ride_id)
    return RideResponse.model_validate(ride)


@router.post("/api/rides/{ride_id}/cancel", response_model=RideResponse)
async def cancel_ride(
    ride_id: str,
    payload: Optional[CancelRideRequest] = None,
    current_user: CurrentUser = Depends(get_current_user),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideResponse:
    """Cancel a ride (customer/admin) or trigger handover/auto-reassign when cancelled by assigned driver."""
    existing = await service.get_ride(ride_id)
    if (
        current_user.role != UserRole.ADMIN
        and existing.customer_id != current_user.uid
        and existing.driver_id != current_user.uid
    ):
        raise ForbiddenAccessException("Only the booking customer or assigned driver can cancel this ride.")
    reason = payload.reason if payload else "Cancelled by user"

    if (
        current_user.role == UserRole.DRIVER
        and existing.status == RideStatus.ACCEPTED.value
        and existing.driver_id == current_user.uid
    ):
        if existing.scheduled_at is not None:
            ride = await service.request_driver_handover(ride_id=ride_id, reason=reason)
        else:
            ride = await service.reject_and_reassign_driver(
                ride_id=ride_id,
                rejecting_driver_id=current_user.uid,
                reason=reason,
            )
        return RideResponse.model_validate(ride)

    ride = await service.cancel_ride(ride_id=ride_id, reason=reason)
    return RideResponse.model_validate(ride)


@router.get("/api/rides/{ride_id}/messages", response_model=List[RideMessageResponse])
async def list_ride_messages(
    ride_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    service: RideApplicationService = Depends(get_ride_service),
) -> List[RideMessageResponse]:
    """List live chat messages between customer and assigned driver for a ride."""
    existing = await service.get_ride(ride_id)
    if (
        current_user.role != UserRole.ADMIN
        and existing.customer_id != current_user.uid
        and existing.driver_id != current_user.uid
    ):
        raise ForbiddenAccessException("Only the customer or assigned driver of this ride can view chat.")
    messages = await service.list_ride_messages(ride_id=ride_id)
    return [RideMessageResponse.model_validate(m) for m in messages]


@router.post(
    "/api/rides/{ride_id}/messages",
    response_model=RideMessageResponse,
    status_code=status.HTTP_201_CREATED,
)
async def send_ride_message(
    ride_id: str,
    payload: CreateRideMessageRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: RideApplicationService = Depends(get_ride_service),
) -> RideMessageResponse:
    """Send a chat message on a ride and stream it immediately via WebSocket."""
    existing = await service.get_ride(ride_id)
    if (
        current_user.role != UserRole.ADMIN
        and existing.customer_id != current_user.uid
        and existing.driver_id != current_user.uid
    ):
        raise ForbiddenAccessException("Only the customer or assigned driver of this ride can send chat messages.")
    if current_user.role == UserRole.DRIVER or (existing.driver_id and existing.driver_id == current_user.uid):
        sender_role = "DRIVER"
    elif current_user.role == UserRole.ADMIN:
        sender_role = "ADMIN"
    else:
        sender_role = "CUSTOMER"
    sender_name = payload.sender_name or current_user.name or ("Tài xế RideEat" if sender_role == "DRIVER" else "Khách hàng")
    saved = await service.send_ride_message(
        ride_id=ride_id,
        sender_id=current_user.uid,
        sender_role=sender_role,
        sender_name=sender_name,
        content=payload.content,
    )
    return RideMessageResponse.model_validate(saved)


@router.websocket("/ws/rides/{ride_id}")
async def ride_tracking_websocket(websocket: WebSocket, ride_id: str) -> None:
    """Real-time WebSocket endpoint for streaming GPS updates and ride status events."""
    ws_manager = websocket.app.state.ws_manager
    await ws_manager.connect(ride_id, websocket)
    try:
        await websocket.send_json(
            {
                "event": "ws.connected",
                "ride_id": ride_id,
                "active_subscribers": ws_manager.get_room_size(ride_id),
            }
        )
        while True:
            data = await websocket.receive_json()
            if isinstance(data, dict) and "latitude" in data and "longitude" in data:
                await ws_manager.broadcast_to_ride(
                    ride_id=ride_id,
                    payload={
                        "event": "ride.location_updated",
                        "ride_id": ride_id,
                        "latitude": data["latitude"],
                        "longitude": data["longitude"],
                        "heading": data.get("heading"),
                        "speed_kmh": data.get("speed_kmh"),
                    },
                )
    except WebSocketDisconnect:
        ws_manager.disconnect(ride_id, websocket)
    except Exception:
        ws_manager.disconnect(ride_id, websocket)
