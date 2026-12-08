"""Ride Application Service orchestrating Pricing Strategies, Inter-Service Calls, WebSockets & Kafka Events."""

import os
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

from app.ai_assistant import RideAIAssistant
from app.models import Ride, RideMessage, RideStatus
from app.pricing_strategy import RidePricingFactory
from app.repositories import RideRepository
from app.schemas import (
    CreateRideRequest,
    RideEstimateRequest,
    RideEstimateResponse,
    VehicleFareOption,
    WeatherSnapshotResponse,
)
from app.weather_service import WeatherAdvisoryService
from app.websocket_manager import RideTrackingWebSocketManager
from services.common.cache.redis_client import RedisManager
from services.common.domain.auto_dispatcher import DriverAutoDispatcher
from services.common.domain.base_service import BaseApplicationService
from services.common.domain.stats import build_daily_weekly_stats, build_partner_earnings_stats
from services.common.exceptions import (
    BusinessRuleViolationException,
    EntityNotFoundException,
    ExternalServiceException,
)
from services.common.http_client import InterServiceHttpClient
from services.common.messaging.interfaces import IEventPublisher
from services.common.observability.telemetry import record_order_state_transition


class RideApplicationService(BaseApplicationService[RideRepository]):
    """OOP Application Service encapsulating Ride booking, lifecycle transitions, and real-time tracking."""

    VN_TZ = timezone(timedelta(hours=7))
    PEAK_HOUR_SURGE_MULTIPLIER = 1.2

    def __init__(
        self,
        repository: RideRepository,
        event_publisher: Optional[IEventPublisher],
        map_client: InterServiceHttpClient,
        promo_client: InterServiceHttpClient,
        ws_manager: RideTrackingWebSocketManager,
        ai_assistant: RideAIAssistant,
        weather_service: Optional[WeatherAdvisoryService] = None,
        auto_dispatcher: Optional[DriverAutoDispatcher] = None,
        payment_client: Optional[InterServiceHttpClient] = None,
        pricing_repo: Optional[Any] = None,
    ) -> None:
        super().__init__(repository=repository, event_publisher=event_publisher)
        self._map_client = map_client
        self._promo_client = promo_client
        self._ws_manager = ws_manager
        self._ai_assistant = ai_assistant
        self._weather_service = weather_service
        self._auto_dispatcher = auto_dispatcher
        self._payment_client = payment_client
        self._pricing_repo = pricing_repo

    async def _sync_pricing_from_db(self) -> None:
        """Refresh RidePricingFactory overrides from PostgreSQL when repository is available."""
        if self._pricing_repo is None or not hasattr(self._pricing_repo, "list_all_ordered"):
            return
        try:
            rows = await self._pricing_repo.list_all_ordered()
            if rows:
                RidePricingFactory.load_overrides(
                    {
                        r.vehicle_type: {
                            "base_fare": r.base_fare,
                            "per_km_rate": r.per_km_rate,
                            "per_minute_rate": r.per_minute_rate,
                            "min_fare": getattr(r, "min_fare", r.base_fare),
                            "max_surge_multiplier": getattr(r, "max_surge_multiplier", 2.5),
                        }
                        for r in rows
                    }
                )
        except Exception as exc:
            self.logger.warning(f"Failed to sync vehicle pricing from PostgreSQL: {exc}")

    @classmethod
    def is_peak_hour_at(cls, target_dt: Optional[datetime] = None) -> bool:
        """Return True during Vietnam peak rush hours (07:00-09:00 and 17:00-19:30 UTC+7)."""
        dt = target_dt or datetime.now(timezone.utc)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        local_dt = dt.astimezone(cls.VN_TZ)
        hour = local_dt.hour
        minute = local_dt.minute
        is_morning_peak = 7 <= hour < 9
        is_evening_peak = (hour in (17, 18)) or (hour == 19 and minute < 30)
        return is_morning_peak or is_evening_peak

    async def get_area_weather(
        self,
        lat: float = 10.7726,
        lng: float = 106.6980,
        force_refresh: bool = False,
    ) -> Dict[str, Any]:
        """Retrieve wide-sector weather snapshot cached 30 minutes in Redis."""
        if self._weather_service is None:
            return WeatherAdvisoryService()._fallback_snapshot(round(lat, 1), round(lng, 1), reason="unavailable")
        return await self._weather_service.get_area_weather(lat=lat, lng=lng, force_refresh=force_refresh)

    async def _resolve_weather_and_surge(
        self,
        pickup_lat: float,
        pickup_lng: float,
        base_surge: float = 1.0,
        scheduled_at: Optional[datetime] = None,
    ) -> Tuple[float, Optional[Dict[str, Any]], bool, bool]:
        """Resolve effective surge multiplier solely from real WeatherAPI data and automatic VN peak hours."""
        weather_info: Optional[Dict[str, Any]] = None
        if self._weather_service is not None:
            weather_info = await self._weather_service.get_area_weather(pickup_lat, pickup_lng)

        is_rain = bool(weather_info.get("is_raining")) if weather_info is not None else False
        is_peak = self.is_peak_hour_at(scheduled_at)

        effective_surge = max(1.0, float(base_surge or 1.0))
        if is_peak:
            effective_surge *= self.PEAK_HOUR_SURGE_MULTIPLIER
        if is_rain:
            effective_surge *= WeatherAdvisoryService.RAIN_SURGE_MULTIPLIER
        effective_surge = min(5.0, round(effective_surge, 2))
        return effective_surge, weather_info, is_rain, is_peak

    async def _resolve_route_metrics(
        self,
        pickup_lat: float,
        pickup_lng: float,
        dropoff_lat: float,
        dropoff_lng: float,
    ) -> Tuple[float, float]:
        """Query map-service for route distance/duration with resilient Haversine fallback."""
        map_resp = await self._map_client.request(
            method="GET",
            path="/api/map/route",
            params={
                "pickup_lat": pickup_lat,
                "pickup_lng": pickup_lng,
                "dropoff_lat": dropoff_lat,
                "dropoff_lng": dropoff_lng,
            },
            raise_on_error=False,
        )
        if map_resp and isinstance(map_resp, dict):
            dist = map_resp.get("distance_km")
            dur = map_resp.get("duration_minutes")
            if dist is not None and dur is not None and float(dist) > 0:
                return round(float(dist), 2), round(float(dur), 1)

        # Fallback: Great-circle Haversine distance * 1.25 road winding factor
        straight_km = RedisManager.haversine_km(pickup_lat, pickup_lng, dropoff_lat, dropoff_lng)
        road_km = max(0.8, round(straight_km * 1.25, 2))
        duration_min = max(3.0, round((road_km / 25.0) * 60.0, 1))
        return road_km, duration_min

    async def _resolve_promo_discount(
        self,
        promo_code: Optional[str],
        order_amount: float,
        customer_id: Optional[str] = None,
        consume_voucher: bool = False,
    ) -> float:
        """Validate promo code via promo-service; reject 4xx invalid/disabled vouchers without falling back."""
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
                        "order_amount": order_amount,
                        "service_type": "ride",
                        "user_id": customer_id or "guest",
                        "consume_voucher": consume_voucher,
                    },
                    raise_on_error=True,
                )
                if promo_resp and isinstance(promo_resp, dict) and "discount_amount" in promo_resp:
                    return min(order_amount, max(0.0, round(float(promo_resp["discount_amount"]), 0)))
            except ExternalServiceException as exc:
                err_msg = str(exc)
                if any(token in err_msg for token in ("Client error", "400", "404", "422")):
                    if consume_voucher:
                        raise BusinessRuleViolationException(
                            f"Mã khuyến mãi '{code}' không hợp lệ, đã tắt hoặc chưa đủ điều kiện áp dụng."
                        )
                    return 0.0
                self.logger.warning(f"Promo service unavailable during ride validation, using fallback: {err_msg}")

        # Built-in fallback promo rules ONLY when promo-service is unreachable (network / 5xx)
        if code in ("RIDEEAT20", "PROMO20", "GIAM20"):
            return min(30000.0, round(order_amount * 0.20, 0))
        if code in ("WELCOME50", "RIDEEAT50"):
            return min(50000.0, round(order_amount * 0.50, 0))
        if code in ("FREERIDE", "GIAM15K"):
            return min(order_amount, 15000.0)
        return 0.0

    async def estimate_fare(
        self,
        req: RideEstimateRequest,
        customer_id: Optional[str] = None,
    ) -> RideEstimateResponse:
        """Compute route distance/duration, weather surge (30m Redis cache), and polymorphic vehicle fares."""
        await self._sync_pricing_from_db()
        distance_km, duration_minutes = await self._resolve_route_metrics(
            req.pickup_lat,
            req.pickup_lng,
            req.dropoff_lat,
            req.dropoff_lng,
        )
        effective_surge, weather_info, is_rain, is_peak = await self._resolve_weather_and_surge(
            pickup_lat=req.pickup_lat,
            pickup_lng=req.pickup_lng,
            base_surge=req.surge_multiplier,
            scheduled_at=req.scheduled_at,
        )
        options: List[VehicleFareOption] = []
        selected_option: Optional[VehicleFareOption] = None
        requested_canonical = RidePricingFactory.canonicalize_vehicle_type(req.vehicle_type)

        for v_type in ("motorbike", "car_4", "car_7", "luxury"):
            capped_surge = min(effective_surge, RidePricingFactory.get_max_surge_for(v_type))
            strategy = RidePricingFactory.create_strategy(
                v_type,
                surge_multiplier=capped_surge,
            )
            est_price = strategy.calculate_fare(distance_km, duration_minutes)
            discount = await self._resolve_promo_discount(req.promo_code, est_price, customer_id)
            final_price = max(0.0, round(est_price - discount, 0))
            opt = VehicleFareOption(
                vehicle_type=strategy.vehicle_type,
                base_fare=strategy.base_fare,
                per_km_rate=strategy.per_km_rate,
                per_minute_rate=strategy.per_minute_rate,
                surge_multiplier=capped_surge,
                estimated_price=est_price,
                discount_amount=discount,
                final_price=final_price,
            )
            options.append(opt)
            if strategy.vehicle_type == requested_canonical:
                selected_option = opt

        return RideEstimateResponse(
            distance_km=distance_km,
            duration_minutes=duration_minutes,
            surge_multiplier=effective_surge,
            selected_vehicle=selected_option or options[0],
            all_options=options,
            is_peak_hour=is_peak,
            peak_hour_multiplier=self.PEAK_HOUR_SURGE_MULTIPLIER if is_peak else 1.0,
            is_raining=is_rain,
            weather_multiplier=WeatherAdvisoryService.RAIN_SURGE_MULTIPLIER if is_rain else 1.0,
            weather_info=WeatherSnapshotResponse.model_validate(weather_info) if weather_info else None,
        )

    async def create_ride(self, customer_id: str, req: CreateRideRequest) -> Ride:
        """Book a new ride, calculate price via Strategy/Decorator + weather, persist, and emit 'ride.created'."""
        await self._sync_pricing_from_db()
        distance_km, duration_minutes = await self._resolve_route_metrics(
            req.pickup_lat,
            req.pickup_lng,
            req.dropoff_lat,
            req.dropoff_lng,
        )
        effective_surge, _, _, _ = await self._resolve_weather_and_surge(
            pickup_lat=req.pickup_lat,
            pickup_lng=req.pickup_lng,
            base_surge=req.surge_multiplier,
            scheduled_at=req.scheduled_at,
        )
        capped_surge = min(effective_surge, RidePricingFactory.get_max_surge_for(req.vehicle_type))
        strategy = RidePricingFactory.create_strategy(
            req.vehicle_type,
            surge_multiplier=capped_surge,
        )
        estimated_price = strategy.calculate_fare(distance_km, duration_minutes)
        discount_amount = await self._resolve_promo_discount(
            req.promo_code,
            estimated_price,
            customer_id=customer_id,
            consume_voucher=True,
        )
        final_price = max(0.0, round(estimated_price - discount_amount, 0))

        ride = Ride(
            customer_id=customer_id,
            pickup_address=req.pickup_address,
            pickup_lat=req.pickup_lat,
            pickup_lng=req.pickup_lng,
            dropoff_address=req.dropoff_address,
            dropoff_lat=req.dropoff_lat,
            dropoff_lng=req.dropoff_lng,
            vehicle_type=strategy.vehicle_type,
            distance_km=distance_km,
            duration_minutes=duration_minutes,
            estimated_price=estimated_price,
            discount_amount=discount_amount,
            final_price=final_price,
            scheduled_at=req.scheduled_at,
            promo_code=req.promo_code.strip().upper() if req.promo_code else None,
            payment_method=req.payment_method,
            current_lat=None,
            current_lng=None,
            customer_lat=req.pickup_lat,
            customer_lng=req.pickup_lng,
        )
        saved = await self._repository.save(ride)
        record_order_state_transition("ride", None, saved.status)

        await self.publish_domain_event(
            topic="ride.created",
            source_service="ride-service",
            payload={
                "ride_id": saved.id,
                "customer_id": saved.customer_id,
                "vehicle_type": saved.vehicle_type,
                "pickup_address": saved.pickup_address,
                "dropoff_address": saved.dropoff_address,
                "distance_km": saved.distance_km,
                "final_price": saved.final_price,
                "status": saved.status,
            },
        )
        if getattr(req, "auto_dispatch", True) and self._auto_dispatcher is not None:
            saved = await self._auto_assign_ride_driver(saved)
        return saved

    async def _auto_assign_ride_driver(
        self,
        ride: Ride,
        excluded_driver_ids: Optional[Set[str]] = None,
        previous_driver_id: Optional[str] = None,
    ) -> Ride:
        """Select optimal online driver via DriverAutoDispatcher and assign atomically."""
        if self._auto_dispatcher is None:
            return ride
        busy_ids: Set[str] = set()
        trip_counts: Dict[str, int] = {}
        if hasattr(self._repository, "list_busy_driver_ids"):
            busy_ids = await self._repository.list_busy_driver_ids()
        if hasattr(self._repository, "count_recent_trips_by_driver"):
            trip_counts = await self._repository.count_recent_trips_by_driver()

        selection = await self._auto_dispatcher.select_best_driver(
            origin_lat=ride.pickup_lat,
            origin_lng=ride.pickup_lng,
            required_vehicle_types=[ride.vehicle_type],
            busy_driver_ids=busy_ids,
            excluded_driver_ids=excluded_driver_ids,
            driver_trip_counts=trip_counts,
        )
        if selection is None:
            return ride

        prev_drv = previous_driver_id or ride.driver_id
        was_reassigned = bool(prev_drv) or bool(
            ride.handover_requested and ride.status == RideStatus.ACCEPTED.value
        )

        prev_status = ride.status
        ride.accept(
            driver_id=selection.driver_id,
            driver_lat=selection.driver_lat,
            driver_lng=selection.driver_lng,
        )
        ride.assignment_score = selection.score
        ride.assignment_reason = selection.reason
        saved = await self._repository.save(ride)
        record_order_state_transition("ride", prev_status, saved.status)

        event_payload = {
            "ride_id": saved.id,
            "customer_id": saved.customer_id,
            "driver_id": saved.driver_id,
            "previous_driver_id": prev_drv if was_reassigned else None,
            "status": saved.status,
            "scheduled_at": saved.scheduled_at.isoformat() if saved.scheduled_at else None,
            "handover_requested": saved.handover_requested,
            "assignment_score": saved.assignment_score,
            "assignment_reason": saved.assignment_reason,
            "verification_otp": saved.verification_otp,
            "current_lat": saved.current_lat,
            "current_lng": saved.current_lng,
            "customer_lat": saved.customer_lat,
            "customer_lng": saved.customer_lng,
        }
        await self.publish_domain_event(
            topic="ride.accepted",
            source_service="ride-service",
            payload=event_payload,
        )
        if was_reassigned:
            await self._ws_manager.broadcast_to_ride(
                ride_id=saved.id,
                payload={"event": "ride.driver_reassigned", "ride": event_payload},
            )
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={"event": "ride.accepted", "ride": event_payload},
        )
        return saved

    async def get_ride(self, ride_id: str, retry_auto_dispatch: bool = False) -> Ride:
        """Retrieve a ride by ID; optionally retry auto-dispatch if waiting after a driver rejection."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        if retry_auto_dispatch and ride.status == RideStatus.SEARCHING.value and self._auto_dispatcher is not None:
            rejected = await self._auto_dispatcher.get_rejected_drivers(f"ride:{ride.id}")
            if rejected:
                ride = await self._auto_assign_ride_driver(ride, excluded_driver_ids=rejected)
        return ride

    async def list_rides_for_user(
        self,
        user_id: str,
        role: str,
        skip: int = 0,
        limit: int = 50,
    ) -> List[Ride]:
        """Return rides filtered by role (customer, driver, or admin)."""
        if role == "driver":
            return await self._repository.list_by_driver(user_id, skip=skip, limit=limit)
        if role == "admin":
            return await self._repository.list_all(skip=skip, limit=limit)
        return await self._repository.list_by_customer(user_id, skip=skip, limit=limit)

    async def get_admin_stats(self) -> Dict[str, Any]:
        """Return today & 7-day rolling ride counts and completed revenue (UTC+7)."""
        cutoff = datetime.now(timezone.utc) - timedelta(days=8)
        records = await self._repository.list_since(cutoff)
        return build_daily_weekly_stats(
            records,
            amount_attr="final_price",
            completed_status=RideStatus.COMPLETED.value,
            cancelled_status=RideStatus.CANCELLED.value,
        )

    async def get_driver_stats(self, driver_id: str) -> Dict[str, Any]:
        """Return real UTC+7 today & all-time ride earnings (80% of final fare) and counts for a driver."""
        records = (
            await self._repository.list_all_by_driver(driver_id)
            if hasattr(self._repository, "list_all_by_driver")
            else await self._repository.list_by_driver(driver_id, skip=0, limit=2000)
        )
        return build_partner_earnings_stats(
            records,
            earning_getter=lambda r: round(
                float(getattr(r, "final_price", None) or getattr(r, "estimated_price", 0.0) or 0.0) * 0.8, 0
            ),
            gross_getter=lambda r: float(getattr(r, "final_price", None) or getattr(r, "estimated_price", 0.0) or 0.0),
            completed_status=RideStatus.COMPLETED.value,
            cancelled_status=RideStatus.CANCELLED.value,
        )

    async def list_available_rides(
        self,
        vehicle_type: Optional[str] = None,
        vehicle_types: Optional[List[str]] = None,
    ) -> List[Ride]:
        """List rides in 'searching' state available for drivers to accept."""
        return await self._repository.list_searching_rides(
            vehicle_type=vehicle_type,
            vehicle_types=vehicle_types,
        )

    async def accept_ride(
        self,
        ride_id: str,
        driver_id: str,
        driver_lat: Optional[float] = None,
        driver_lng: Optional[float] = None,
    ) -> Ride:
        """Driver accepts a searching ride (or claims a handover scheduled ride) atomically."""
        existing = await self._repository.get_by_id_or_raise(ride_id)
        was_handover = (
            existing.status == RideStatus.ACCEPTED.value
            and existing.scheduled_at is not None
            and bool(existing.handover_requested)
        )
        previous_driver_id = existing.driver_id

        prev_status = existing.status
        if hasattr(self._repository, "atomic_accept"):
            saved = await self._repository.atomic_accept(
                ride_id=ride_id,
                driver_id=driver_id,
                driver_lat=driver_lat,
                driver_lng=driver_lng,
            )
        else:
            existing.accept(driver_id=driver_id, driver_lat=driver_lat, driver_lng=driver_lng)
            saved = await self._repository.save(existing)
        record_order_state_transition("ride", prev_status, saved.status)

        event_payload = {
            "ride_id": saved.id,
            "customer_id": saved.customer_id,
            "driver_id": saved.driver_id,
            "previous_driver_id": previous_driver_id if was_handover else None,
            "status": saved.status,
            "scheduled_at": saved.scheduled_at.isoformat() if saved.scheduled_at else None,
            "handover_requested": saved.handover_requested,
            "verification_otp": saved.verification_otp,
            "current_lat": saved.current_lat,
            "current_lng": saved.current_lng,
            "customer_lat": saved.customer_lat,
            "customer_lng": saved.customer_lng,
        }
        await self.publish_domain_event(
            topic="ride.accepted",
            source_service="ride-service",
            payload=event_payload,
        )
        if was_handover:
            await self._ws_manager.broadcast_to_ride(
                ride_id=saved.id,
                payload={"event": "ride.driver_reassigned", "ride": event_payload},
            )
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={"event": "ride.accepted", "ride": event_payload},
        )
        return saved

    async def arrive_ride(self, ride_id: str) -> Ride:
        """Mark driver arrival at pickup point (enforces scheduled_at time gate)."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        ride.mark_arrived()
        saved = await self._repository.save(ride)
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={
                "event": "ride.arrived",
                "ride_id": saved.id,
                "status": saved.status,
                "driver_id": saved.driver_id,
                "arrived_at": saved.arrived_at.isoformat() if saved.arrived_at else None,
            },
        )
        return saved

    async def request_driver_handover(self, ride_id: str, reason: str) -> Ride:
        """Mark an accepted scheduled ride as awaiting a replacement driver, auto-reassigning immediately if available."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        old_driver_id = ride.driver_id
        ride.request_driver_handover(reason=reason)
        saved = await self._repository.save(ride)
        event_payload = {
            "ride_id": saved.id,
            "customer_id": saved.customer_id,
            "driver_id": saved.driver_id,
            "status": saved.status,
            "handover_requested": saved.handover_requested,
            "handover_reason": saved.handover_reason,
            "scheduled_at": saved.scheduled_at.isoformat() if saved.scheduled_at else None,
        }
        await self.publish_domain_event(
            topic="ride.handover_requested",
            source_service="ride-service",
            payload=event_payload,
        )
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={"event": "ride.handover_requested", "ride": event_payload},
        )
        if self._auto_dispatcher is not None and old_driver_id:
            excluded = await self._auto_dispatcher.record_rejection(f"ride:{saved.id}", old_driver_id)
            saved = await self._auto_assign_ride_driver(
                saved,
                excluded_driver_ids=excluded,
                previous_driver_id=old_driver_id,
            )
        return saved

    async def cancel_driver_handover(self, ride_id: str) -> Ride:
        """Withdraw an active handover request so the current driver keeps the scheduled ride."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        ride.cancel_driver_handover()
        saved = await self._repository.save(ride)
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={
                "event": "ride.handover_cancelled",
                "ride_id": saved.id,
                "driver_id": saved.driver_id,
                "handover_requested": False,
            },
        )
        return saved

    async def start_ride(self, ride_id: str, otp_code: Optional[str] = None) -> Ride:
        """Transition ride to 'in_progress' after verifying OTP/QR and broadcast to WebSocket room."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        prev_status = ride.status
        ride.start_ride(otp_code=otp_code)
        saved = await self._repository.save(ride)
        record_order_state_transition("ride", prev_status, saved.status)

        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={
                "event": "ride.started",
                "ride_id": saved.id,
                "status": saved.status,
                "driver_id": saved.driver_id,
            },
        )
        return saved

    async def update_ride_location(
        self,
        ride_id: str,
        latitude: float,
        longitude: float,
        heading: Optional[float] = None,
        speed_kmh: Optional[float] = None,
    ) -> Dict[str, Any]:
        """Update driver live GPS coordinates and stream to connected WebSocket clients."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        ride.update_live_location(latitude=latitude, longitude=longitude)
        saved = await self._repository.save(ride)

        location_payload = {
            "event": "ride.location_updated",
            "ride_id": saved.id,
            "driver_id": saved.driver_id,
            "status": saved.status,
            "latitude": saved.current_lat,
            "longitude": saved.current_lng,
            "heading": heading,
            "speed_kmh": speed_kmh,
        }
        delivered = await self._ws_manager.broadcast_to_ride(saved.id, location_payload)
        location_payload["ws_clients_notified"] = delivered
        return location_payload

    async def update_customer_location(
        self,
        ride_id: str,
        latitude: float,
        longitude: float,
    ) -> Dict[str, Any]:
        """Update customer live GPS coordinates and stream to connected WebSocket clients."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        ride.update_customer_location(latitude=latitude, longitude=longitude)
        saved = await self._repository.save(ride)

        location_payload = {
            "event": "ride.customer_location_updated",
            "ride_id": saved.id,
            "customer_id": saved.customer_id,
            "status": saved.status,
            "latitude": saved.customer_lat,
            "longitude": saved.customer_lng,
        }
        delivered = await self._ws_manager.broadcast_to_ride(saved.id, location_payload)
        location_payload["ws_clients_notified"] = delivered
        return location_payload

    async def complete_ride(self, ride_id: str) -> Ride:
        """Complete an in-progress ride, release held escrow payout (80/20), and emit 'ride.completed'."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        prev_status = ride.status
        ride.complete_ride()
        saved = await self._repository.save(ride)
        record_order_state_transition("ride", prev_status, saved.status)

        payout_info = await self._trigger_payment_release(saved)
        saved.payout_status = payout_info["payout_status"]
        saved.driver_payout = payout_info["driver_payout"]
        saved.platform_fee = payout_info["platform_fee"]

        event_payload = {
            "ride_id": saved.id,
            "customer_id": saved.customer_id,
            "driver_id": saved.driver_id,
            "final_price": saved.final_price,
            "payment_method": saved.payment_method,
            "distance_km": saved.distance_km,
            "status": saved.status,
            **payout_info,
        }
        await self.publish_domain_event(
            topic="ride.completed",
            source_service="ride-service",
            payload=event_payload,
        )
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={"event": "ride.completed", "ride": event_payload},
        )
        return saved

    async def reject_and_reassign_driver(
        self,
        ride_id: str,
        rejecting_driver_id: str,
        reason: str = "Tài xế từ chối chuyến",
    ) -> Ride:
        """Release the rejecting driver without cancelling the customer booking and auto-assign next best driver."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        excluded: Set[str] = {rejecting_driver_id} if rejecting_driver_id else set()
        if self._auto_dispatcher is not None and rejecting_driver_id:
            excluded = await self._auto_dispatcher.record_rejection(f"ride:{ride.id}", rejecting_driver_id)

        prev_status = ride.status
        ride.release_driver_for_reassign()
        saved = await self._repository.save(ride)
        record_order_state_transition("ride", prev_status, saved.status)

        searching_payload = {
            "ride_id": saved.id,
            "customer_id": saved.customer_id,
            "driver_id": None,
            "previous_driver_id": rejecting_driver_id,
            "reason": reason,
            "status": saved.status,
            "assignment_reason": saved.assignment_reason,
        }
        await self.publish_domain_event(
            topic="ride.driver_rejected",
            source_service="ride-service",
            payload=searching_payload,
        )
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={"event": "ride.searching", "ride": searching_payload},
        )

        if self._auto_dispatcher is not None:
            saved = await self._auto_assign_ride_driver(
                saved,
                excluded_driver_ids=excluded,
                previous_driver_id=rejecting_driver_id,
            )
        return saved

    async def _call_payment_internal(
        self, path: str, json_body: Dict[str, Any], customer_id: str
    ) -> Optional[Dict[str, Any]]:
        """Invoke payment-service internal Saga endpoint with authenticated service key."""
        if self._payment_client is None:
            return None
        internal_secret = os.getenv("INTERNAL_SERVICE_SECRET", "rideeat-internal-service-secret-2026")
        resp = await self._payment_client.request(
            method="POST",
            path=path,
            json_body=json_body,
            headers={
                "X-Internal-Service-Key": internal_secret,
                "X-User-ID": customer_id,
                "X-User-Role": "admin",
            },
            raise_on_error=False,
        )
        return resp if isinstance(resp, dict) else None

    async def _trigger_payment_release(self, ride: Ride) -> Dict[str, Any]:
        """Release held escrow funds to driver (80%) and platform (20%) upon ride completion."""
        fallback = {
            "payout_status": "pending_async",
            "driver_payout": 0.0,
            "platform_fee": 0.0,
        }
        resp = await self._call_payment_internal(
            path="/api/payments/release",
            json_body={
                "reference_id": ride.id,
                "reference_type": "ride",
                "driver_id": ride.driver_id,
                "total_amount": ride.final_price,
            },
            customer_id=ride.customer_id,
        )
        if not resp:
            return fallback
        return {
            "payout_status": str(resp.get("status") or "pending_async"),
            "driver_payout": float(resp.get("driver_amount") or 0.0),
            "platform_fee": float(resp.get("platform_fee") or 0.0),
        }

    async def _trigger_payment_rollback(self, ride: Ride, reason: str) -> Dict[str, Any]:
        """Synchronously trigger idempotent Saga refund on payment-service when a ride is cancelled."""
        fallback = {
            "refund_status": "pending_async",
            "refunded_amount": 0.0,
            "wallet_balance": None,
            "refund_transaction_id": None,
        }
        resp = await self._call_payment_internal(
            path="/api/payments/rollback",
            json_body={
                "reference_id": ride.id,
                "reference_type": "ride",
                "user_id": ride.customer_id,
                "reason": f"Hoàn tiền hủy chuyến xe #{ride.id[:8].upper()}: {reason}",
            },
            customer_id=ride.customer_id,
        )
        if not resp:
            return fallback
        return {
            "refund_status": str(resp.get("status") or "pending_async"),
            "refunded_amount": float(resp.get("refunded_amount") or 0.0),
            "wallet_balance": resp.get("wallet_balance"),
            "refund_transaction_id": resp.get("refund_transaction_id"),
        }

    async def cancel_ride(self, ride_id: str, reason: str) -> Ride:
        """Cancel a ride, trigger Saga payment rollback, and publish 'ride.cancelled' event."""
        ride = await self._repository.get_by_id_or_raise(ride_id)
        assigned_driver_id = ride.driver_id
        prev_status = ride.status
        ride.cancel_ride(reason=reason)
        saved = await self._repository.save(ride)
        record_order_state_transition("ride", prev_status, saved.status)
        if self._auto_dispatcher is not None and assigned_driver_id:
            await self._auto_dispatcher.release_driver_lock(assigned_driver_id)

        refund_info = await self._trigger_payment_rollback(saved, saved.cancel_reason or reason)
        saved.refund_status = refund_info["refund_status"]
        saved.refunded_amount = refund_info["refunded_amount"]
        saved.wallet_balance = refund_info["wallet_balance"]
        saved.refund_transaction_id = refund_info["refund_transaction_id"]

        event_payload = {
            "ride_id": saved.id,
            "customer_id": saved.customer_id,
            "driver_id": saved.driver_id,
            "reason": saved.cancel_reason,
            "status": saved.status,
            "final_price": saved.final_price,
            "payment_method": saved.payment_method,
            **refund_info,
        }
        await self.publish_domain_event(
            topic="ride.cancelled",
            source_service="ride-service",
            payload=event_payload,
        )
        await self._ws_manager.broadcast_to_ride(
            ride_id=saved.id,
            payload={"event": "ride.cancelled", "ride": event_payload},
        )
        return saved

    async def get_ride_by_share_token(self, share_token: str) -> Ride:
        """Retrieve a ride for public safety tracking via its unique share_token."""
        ride = await self._repository.get_by_share_token(share_token)
        if ride is None:
            raise EntityNotFoundException("RideShareToken", share_token)
        return ride

    async def ask_ai_support(
        self,
        question: str,
        distance_km: Optional[float] = None,
        duration_minutes: Optional[float] = None,
        surge_multiplier: float = 1.0,
    ) -> Dict[str, Any]:
        """Delegate customer support / fare inquiry to RideAIAssistant using latest DB pricing."""
        await self._sync_pricing_from_db()
        return await self._ai_assistant.answer_support_query(
            question=question,
            distance_km=distance_km,
            duration_minutes=duration_minutes,
            surge_multiplier=surge_multiplier,
        )

    async def list_ride_messages(self, ride_id: str) -> List[RideMessage]:
        """Return chronological chat history for a ride."""
        await self.get_ride(ride_id)
        return await self._repository.list_messages(ride_id=ride_id)

    async def send_ride_message(
        self,
        ride_id: str,
        sender_id: str,
        sender_role: str,
        sender_name: str,
        content: str,
    ) -> RideMessage:
        """Persist a chat message and broadcast it live over the ride WebSocket room."""
        await self.get_ride(ride_id)
        clean_content = (content or "").strip()
        msg = RideMessage(
            ride_id=ride_id,
            sender_id=sender_id,
            sender_role=sender_role,
            sender_name=(sender_name or "Người dùng").strip()[:120],
            content=clean_content[:1000],
        )
        saved = await self._repository.add_message(msg)
        msg_payload = {
            "id": saved.id,
            "ride_id": saved.ride_id,
            "sender_id": saved.sender_id,
            "sender_role": saved.sender_role,
            "sender_name": saved.sender_name,
            "content": saved.content,
            "created_at": saved.created_at.isoformat() if saved.created_at else None,
        }
        await self._ws_manager.broadcast_to_ride(
            ride_id=ride_id,
            payload={"event": "ride.chat_message", "ride_id": ride_id, "message": msg_payload},
        )
        await self.publish_domain_event(
            topic="ride.chat_message",
            source_service="ride-service",
            payload=msg_payload,
        )
        return saved
