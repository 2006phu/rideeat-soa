"""Unit Test Suite for Core Domain Services: Ride, Food & Map (Step 3 Test Gate)."""

import os
import sys
import unittest
from datetime import datetime, timezone
import importlib.util

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT_DIR)

from services.common.cache.redis_client import RedisManager
from services.common.contracts.dtos import FoodOrderSummaryDTO, RideEstimateDTO
from services.common.contracts.enums import OrderStatus, RideStatus, VehicleType
from services.common.exceptions import (
    BusinessRuleViolationException,
    InvalidStateTransitionException,
)

# Load modules using absolute paths to avoid hyphen-in-package issues
def load_module(mod_name: str, rel_path: str):
    full_path = os.path.join(ROOT_DIR, rel_path)
    service_root = os.path.dirname(os.path.dirname(full_path))
    # Purge cached 'app' package so the new service's 'app' is cleanly resolved
    for key in list(sys.modules.keys()):
        if key == "app" or key.startswith("app."):
            sys.modules.pop(key, None)
    if service_root in sys.path:
        sys.path.remove(service_root)
    sys.path.insert(0, service_root)
    spec = importlib.util.spec_from_file_location(mod_name, full_path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


ride_models = load_module("ride_models", "services/ride-service/app/models.py")
ride_pricing = load_module("ride_pricing", "services/ride-service/app/pricing_strategy.py")
food_models = load_module("food_models", "services/food-service/app/models.py")
map_adapters = load_module("map_adapters", "services/map-service/app/adapters.py")


class TestCoreDomainServices(unittest.IsolatedAsyncioTestCase):
    """Step 3 Test Gate: Verifies Ride State Machine, Food State Machine, Pricing Strategy & Map Geometry."""

    def test_01_ride_state_machine_happy_path(self) -> None:
        """Verifies full lifecycle: searching -> accepted -> in_progress -> completed."""
        ride = ride_models.Ride(
            id="ride-lifecycle-1",
            customer_id="cust-01",
            pickup_address="Cho Ben Thanh, Q1",
            pickup_lat=10.7725,
            pickup_lng=106.6980,
            dropoff_address="Landmark 81, Binh Thanh",
            dropoff_lat=10.7950,
            dropoff_lng=106.7218,
            vehicle_type="motorbike",
            distance_km=4.2,
            duration_minutes=12.0,
            estimated_price=35000.0,
            final_price=35000.0,
            status=ride_models.RideStatus.SEARCHING.value,
            verification_otp="1234",
            share_token="token-abc",
        )
        self.assertEqual(ride.status, "searching")

        # 1. Accept ride
        ride.accept(driver_id="driver-88", driver_lat=10.7725, driver_lng=106.6980)
        self.assertEqual(ride.status, "accepted")
        self.assertEqual(ride.driver_id, "driver-88")
        self.assertEqual(ride.current_lat, 10.7725)

        # 2. Update GPS coordinates during accepted state
        ride.update_live_location(10.7730, 106.6985)
        self.assertEqual(ride.current_lat, 10.7730)

        # 3. Start ride with verified OTP
        ride.start_ride(otp_code="1234")
        self.assertEqual(ride.status, "in_progress")

        # 4. Complete ride
        ride.complete_ride()
        self.assertEqual(ride.status, "completed")
        self.assertEqual(ride.current_lat, 10.7950)
        self.assertEqual(ride.current_lng, 106.7218)

    def test_02_ride_state_machine_invalid_transitions(self) -> None:
        """Verifies domain rules prevent invalid state transitions and invalid OTP."""
        ride = ride_models.Ride(
            id="ride-invalid-1",
            customer_id="cust-01",
            pickup_address="A",
            pickup_lat=10.7,
            pickup_lng=106.7,
            dropoff_address="B",
            dropoff_lat=10.8,
            dropoff_lng=106.8,
            status=ride_models.RideStatus.SEARCHING.value,
            verification_otp="9999",
        )

        # Cannot complete a ride that is still searching
        with self.assertRaises(InvalidStateTransitionException):
            ride.complete_ride()

        # Cannot accept without driver_id
        with self.assertRaises(BusinessRuleViolationException):
            ride.accept(driver_id="")

        ride.accept(driver_id="driver-01")

        # Wrong OTP rejected
        with self.assertRaises(BusinessRuleViolationException):
            ride.start_ride(otp_code="0000")

        # Cancel from accepted state
        ride.cancel_ride(reason="Customer changed mind")
        self.assertEqual(ride.status, "cancelled")

        # Cannot restart or accept a cancelled ride
        with self.assertRaises(InvalidStateTransitionException):
            ride.accept(driver_id="driver-02")

    def test_03_ride_to_estimate_dto_contract(self) -> None:
        """Verifies Ride entity exports a valid strongly-typed RideEstimateDTO."""
        ride = ride_models.Ride(
            id="ride-dto-1",
            customer_id="cust-01",
            pickup_address="Chợ Bến Thành",
            pickup_lat=10.7725,
            pickup_lng=106.6980,
            dropoff_address="Landmark 81",
            dropoff_lat=10.7950,
            dropoff_lng=106.7218,
            vehicle_type="car_4",
            distance_km=4.5,
            duration_minutes=12.0,
            estimated_price=85000.0,
            final_price=85000.0,
        )
        dto: RideEstimateDTO = ride.to_estimate_dto()
        self.assertEqual(dto.vehicle_type, VehicleType.CAR_4)
        self.assertEqual(dto.distance_km, 4.5)
        self.assertEqual(dto.total_fare, 85000.0)
        self.assertEqual(dto.origin.address, "Chợ Bến Thành")

    def test_04_food_order_state_machine_lifecycle(self) -> None:
        """Verifies food order state machine: pending -> confirmed -> preparing -> delivering -> completed."""
        order = food_models.FoodOrder(
            id="ord-lifecycle-1",
            customer_id="cust-02",
            restaurant_id="rest-01",
            items_json='[{"item_id": "dish-1", "name": "Pho Bo", "price": 55000, "qty": 2}]',
            subtotal=110000.0,
            delivery_fee=15000.0,
            total_amount=125000.0,
            delivery_address="123 Nguyen Trai, Q5",
            delivery_lat=10.7550,
            delivery_lng=106.6750,
            status=food_models.FoodOrderStatus.PENDING.value,
        )
        self.assertEqual(order.status, "pending")
        self.assertEqual(len(order.items), 1)

        # 1. Restaurant confirms
        order.confirm_by_restaurant()
        self.assertEqual(order.status, "confirmed")

        # 2. Kitchen prepares
        order.mark_preparing()
        self.assertEqual(order.status, "preparing")

        # 3. Assign driver
        order.assign_driver(driver_id="driver-food-1")
        self.assertEqual(order.status, "delivering")
        self.assertEqual(order.driver_id, "driver-food-1")

        # 4. Delivery completed
        order.complete_delivery()
        self.assertEqual(order.status, "completed")

        # 5. Export summary DTO
        dto: FoodOrderSummaryDTO = order.to_summary_dto("Pho 24")
        self.assertEqual(dto.order_id, "ord-lifecycle-1")
        self.assertEqual(dto.restaurant_name, "Pho 24")
        self.assertEqual(dto.total_amount, 125000.0)

    def test_05_food_order_invalid_transitions(self) -> None:
        """Verifies invalid transitions on FoodOrder entity."""
        order = food_models.FoodOrder(
            id="ord-inv-1",
            customer_id="cust-02",
            restaurant_id="rest-01",
            status=food_models.FoodOrderStatus.PENDING.value,
        )
        # Cannot complete order directly from pending
        with self.assertRaises(InvalidStateTransitionException):
            order.complete_delivery()

        # Cannot assign driver with empty ID
        order.confirm_by_restaurant()
        with self.assertRaises(BusinessRuleViolationException):
            order.assign_driver(driver_id="")

    def test_06_pricing_strategy_calculation_and_surge(self) -> None:
        """Verifies base fare formulas and surge decorator boundaries."""
        factory = ride_pricing.RidePricingFactory

        # Bike: 12,000 + (3.0 * 4,500) + (10.0 * 300) = 12,000 + 13,500 + 3,000 = 28,500
        bike = factory.create_strategy("motorbike", surge_multiplier=1.0)
        self.assertEqual(bike.calculate_fare(3.0, 10.0), 28500.0)

        # Car 4: 25,000 + (3.0 * 11,000) + (10.0 * 500) = 25,000 + 33,000 + 5,000 = 63,000
        car4 = factory.create_strategy("car_4", surge_multiplier=1.0)
        self.assertEqual(car4.calculate_fare(3.0, 10.0), 63000.0)

        # Car 4 with 2.0x surge = 126,000
        car4_surge = factory.create_strategy("car_4", surge_multiplier=2.0)
        self.assertEqual(car4_surge.calculate_fare(3.0, 10.0), 126000.0)

        # Surge out of bounds (< 1.0 or > 5.0) raises error
        with self.assertRaises(BusinessRuleViolationException):
            factory.create_strategy("motorbike", surge_multiplier=0.8)
        with self.assertRaises(BusinessRuleViolationException):
            factory.create_strategy("motorbike", surge_multiplier=6.0)

    async def test_07_map_haversine_and_landmark_fallback(self) -> None:
        """Verifies great-circle Haversine distance and Nominatim/OSRM landmark routing."""
        # Distance between Ben Thanh (10.7725, 106.6980) and Landmark 81 (10.7950, 106.7218)
        dist = RedisManager.haversine_km(10.7725, 106.6980, 10.7950, 106.7218)
        self.assertGreater(dist, 2.5)
        self.assertLess(dist, 4.5)

        # Symmetric
        dist_rev = RedisManager.haversine_km(10.7950, 106.7218, 10.7725, 106.6980)
        self.assertAlmostEqual(dist, dist_rev, places=4)

        # Distance to same point is 0
        self.assertEqual(RedisManager.haversine_km(10.7725, 106.6980, 10.7725, 106.6980), 0.0)

        # OSRM Route Adapter returns valid road distance and waypoints polyline
        router = map_adapters.OSRMRoutingAdapter()
        route = await router.calculate_route(10.7725, 106.6980, 10.7950, 106.7218)
        self.assertGreater(route.distance_km, 2.0)
        self.assertGreater(route.duration_minutes, 1.0)
        self.assertTrue(len(route.polyline) >= 2)
        self.assertTrue(len(route.waypoints) >= 2)

        # Nominatim Geocoder resolves landmarks
        geocoder = map_adapters.NominatimGeocodingAdapter()
        geo_res = await geocoder.geocode("Cho Ben Thanh")
        self.assertAlmostEqual(geo_res.latitude, 10.7725, places=2)
        self.assertAlmostEqual(geo_res.longitude, 106.6980, places=2)

    def test_08_food_customer_cancel_restrictions(self) -> None:
        """Customers can cancel only when BOTH restaurant (pending) and driver (driver_id=None) have not accepted."""
        # Case 1: pending + no driver -> cancel succeeds
        pending_order = food_models.FoodOrder(
            id="food-cancel-ok",
            customer_id="cust-01",
            restaurant_id="rest-pho-thin-01",
            items_json='[{"menu_item_id": "m1", "name": "Pho", "price": 65000, "quantity": 1}]',
            subtotal=65000.0,
            delivery_fee=15000.0,
            discount_amount=0.0,
            total_amount=80000.0,
            delivery_address="Ben Thanh",
            delivery_lat=10.7725,
            delivery_lng=106.6980,
            status=food_models.FoodOrderStatus.PENDING.value,
        )
        pending_order.cancel_order(reason="Khach doi y", by_customer=True)
        self.assertEqual(pending_order.status, "cancelled")

        # Case 2: driver accepted while pending -> customer cancel raises BusinessRuleViolationException
        driver_accepted = food_models.FoodOrder(
            id="food-cancel-drv",
            customer_id="cust-01",
            restaurant_id="rest-pho-thin-01",
            driver_id="demo-driver-001",
            items_json='[{"menu_item_id": "m1", "name": "Pho", "price": 65000, "quantity": 1}]',
            subtotal=65000.0,
            delivery_fee=15000.0,
            discount_amount=0.0,
            total_amount=80000.0,
            delivery_address="Ben Thanh",
            delivery_lat=10.7725,
            delivery_lng=106.6980,
            status=food_models.FoodOrderStatus.PENDING.value,
        )
        with self.assertRaises(BusinessRuleViolationException):
            driver_accepted.cancel_order(reason="Khach huy tre", by_customer=True)

        # Case 3: restaurant confirmed -> customer cancel raises BusinessRuleViolationException
        rest_confirmed = food_models.FoodOrder(
            id="food-cancel-rest",
            customer_id="cust-01",
            restaurant_id="rest-pho-thin-01",
            items_json='[{"menu_item_id": "m1", "name": "Pho", "price": 65000, "quantity": 1}]',
            subtotal=65000.0,
            delivery_fee=15000.0,
            discount_amount=0.0,
            total_amount=80000.0,
            delivery_address="Ben Thanh",
            delivery_lat=10.7725,
            delivery_lng=106.6980,
            status=food_models.FoodOrderStatus.CONFIRMED.value,
        )
        with self.assertRaises(BusinessRuleViolationException):
            rest_confirmed.cancel_order(reason="Khach huy tre", by_customer=True)

    def test_09_vehicle_category_normalization_and_jwt(self) -> None:
        """Verifies Bike vs Car vehicle category normalization and JWT vehicle_type preservation."""
        from services.common.security.firebase_auth import FirebaseAuthVerifier, normalize_vehicle_category

        self.assertEqual(normalize_vehicle_category("motorbike"), "BIKE")
        self.assertEqual(normalize_vehicle_category("BIKE"), "BIKE")
        self.assertEqual(normalize_vehicle_category("car4"), "CAR")
        self.assertEqual(normalize_vehicle_category("car_4"), "CAR")
        self.assertEqual(normalize_vehicle_category("car_7"), "CAR")
        self.assertEqual(normalize_vehicle_category("luxury"), "CAR")

        verifier = FirebaseAuthVerifier(secret_key="test-secret-key")
        car_token = verifier.create_signed_token(
            uid="demo-driver-002",
            email="drivercar@rideeat.vn",
            role="driver",
            name="Le Van Hung",
            vehicle_type="car4",
        )
        principal = verifier.verify_token(car_token)
        self.assertEqual(principal.uid, "demo-driver-002")
        self.assertEqual(principal.vehicle_type, "car4")

    def test_10_scheduled_ride_time_gate_and_handover(self) -> None:
        """Verifies scheduled rides allow immediate accept, lock arrive/start before scheduled_at, and require replacement on driver cancel."""
        from datetime import timedelta

        future_time = datetime.now(timezone.utc) + timedelta(minutes=30)

        ride = ride_models.Ride(
            id="ride-sched-01",
            customer_id="demo-customer-001",
            pickup_address="Ben Thanh",
            pickup_lat=10.7726,
            pickup_lng=106.6980,
            dropoff_address="Landmark 81",
            dropoff_lat=10.7952,
            dropoff_lng=106.7218,
            vehicle_type="motorbike",
            distance_km=4.2,
            duration_minutes=12.0,
            estimated_price=30000.0,
            discount_amount=0.0,
            final_price=30000.0,
            status=ride_models.RideStatus.SEARCHING.value,
            verification_otp="1234",
            scheduled_at=future_time,
            handover_requested=False,
        )

        # 1. Driver claims scheduled ride immediately
        ride.accept(driver_id="demo-driver-001")
        self.assertEqual(ride.status, ride_models.RideStatus.ACCEPTED.value)
        self.assertEqual(ride.driver_id, "demo-driver-001")

        # 2. Cannot mark arrived or start ride before scheduled_at
        with self.assertRaises(BusinessRuleViolationException):
            ride.mark_arrived()
        with self.assertRaises(BusinessRuleViolationException):
            ride.start_ride(otp_code=ride.verification_otp)

        # 3. Driver wants to cancel -> handover requested, original driver stays locked
        ride.request_driver_handover(reason="Ban viec dot xuat")
        self.assertTrue(ride.handover_requested)
        self.assertEqual(ride.driver_id, "demo-driver-001")
        self.assertEqual(ride.status, ride_models.RideStatus.ACCEPTED.value)

        # Same driver cannot accept their own handover
        with self.assertRaises(BusinessRuleViolationException):
            ride.accept(driver_id="demo-driver-001")

        # 4. Replacement driver takes over atomically -> original driver released
        ride.accept(driver_id="demo-driver-003")
        self.assertEqual(ride.driver_id, "demo-driver-003")
        self.assertFalse(ride.handover_requested)

        # 5. Once scheduled time arrives, mark_arrived & start_ride succeed
        ride.scheduled_at = datetime.now(timezone.utc) - timedelta(seconds=5)
        ride.mark_arrived()
        self.assertIsNotNone(ride.arrived_at)
        ride.start_ride(otp_code=ride.verification_otp)
        self.assertEqual(ride.status, ride_models.RideStatus.IN_PROGRESS.value)

    async def test_11_weather_wide_cell_caching_and_rain_detection(self) -> None:
        """Verifies wide (~11 km) weather grid cell rounding, 30-min Redis cache reuse, and rain detection."""
        weather_mod = load_module("ride_weather", "services/ride-service/app/weather_service.py")
        cache = RedisManager("redis://localhost:16379/0")  # uses resilient in-memory fallback

        svc = weather_mod.WeatherAdvisoryService(
            api_key="dummy-key",
            cache_provider=cache,
            cache_ttl_seconds=1800,
            grid_precision=1,
        )
        # Verify nearby points map onto same ~11 km wide cell
        self.assertEqual(svc._cell_coords(10.7726, 106.6980), (10.8, 106.7))
        self.assertEqual(svc._cell_coords(10.7952, 106.7218), (10.8, 106.7))
        self.assertTrue(svc._is_rain_condition(0.5, 1003, "Partly cloudy"))
        self.assertTrue(svc._is_rain_condition(0.0, 1183, "Light rain"))
        self.assertFalse(svc._is_rain_condition(0.0, 1006, "Có mây"))
        self.assertFalse(svc._is_rain_condition(0.07, 1063, "Mưa lác đác gần đây"))
        self.assertFalse(svc._is_rain_condition(0.05, 1180, "Patchy light rain"))

        # Seed cache for cell (10.8, 106.7) and confirm different coordinates in same wide zone reuse cache
        cached_payload = {
            "is_raining": True,
            "weather_label": "RAIN",
            "weather_multiplier": 1.25,
            "temp_c": 27.0,
            "precip_mm": 1.8,
            "humidity": 88,
            "condition_text": "Mưa vừa",
            "condition_code": 1189,
            "location_name": "TP. Hồ Chí Minh",
            "zone_cell": "10.8,106.7 (~11 km)",
            "cache_ttl_seconds": 1800,
            "cached": False,
            "fetched_at": "2026-12-01T03:00:00+00:00",
            "source": "weatherapi-live",
        }
        await cache.set_json(svc._cache_key(10.8, 106.7), cached_payload, ttl_seconds=1800)

        snap = await svc.get_area_weather(10.7952, 106.7218)
        self.assertTrue(snap["cached"])
        self.assertTrue(snap["is_raining"])
        self.assertEqual(snap["weather_multiplier"], 1.25)
        self.assertEqual(snap["cache_ttl_seconds"], 1800)

    async def test_12_auto_dispatcher_multi_criteria_scoring_and_locks(self) -> None:
        """Verifies DriverAutoDispatcher multi-criteria scoring, vehicle/busy filtering, and atomic Redis locks."""
        from services.common.domain.auto_dispatcher import DriverAutoDispatcher

        class StubHttpClient:
            def __init__(self, responses):
                self._responses = responses

            async def request(self, method, path, **kwargs):
                return self._responses.get(path)

        cache = RedisManager("redis://localhost:16379/0")
        map_cli = StubHttpClient(
            {
                "/api/map/drivers/nearby": {
                    "drivers": [
                        {"driver_id": "demo-driver-002", "vehicle_type": "car4", "distance_km": 0.1, "eta_minutes": 1.0, "latitude": 10.7727, "longitude": 106.6981},
                        {"driver_id": "demo-driver-001", "vehicle_type": "motorbike", "distance_km": 0.4, "eta_minutes": 1.5, "latitude": 10.7731, "longitude": 106.6983},
                        {"driver_id": "demo-driver-003", "vehicle_type": "motorbike", "distance_km": 1.8, "eta_minutes": 4.3, "latitude": 10.7795, "longitude": 106.7065},
                    ]
                }
            }
        )
        user_cli = StubHttpClient(
            {
                "/api/users/drivers": [
                    {"user_id": "demo-driver-002", "vehicle_type": "car4", "license_plate": "51A-888.99", "status": "approved", "is_online": True},
                    {"user_id": "demo-driver-001", "vehicle_type": "motorbike", "license_plate": "59-X3 888.99", "status": "approved", "is_online": True},
                    {"user_id": "demo-driver-003", "vehicle_type": "motorbike", "license_plate": "59-C2 456.78", "status": "approved", "is_online": True},
                ]
            }
        )
        rating_cli = StubHttpClient(
            {
                "/api/ratings/summary/driver/demo-driver-001": {"average_stars": 4.9, "total_reviews": 120},
                "/api/ratings/summary/driver/demo-driver-003": {"average_stars": 4.5, "total_reviews": 20},
            }
        )

        dispatcher = DriverAutoDispatcher(
            map_client=map_cli,
            user_client=user_cli,
            rating_client=rating_cli,
            cache_provider=cache,
        )

        # 1. Must ignore closer car4 driver (demo-driver-002) and select best motorbike (demo-driver-001)
        win1 = await dispatcher.select_best_driver(
            origin_lat=10.7726,
            origin_lng=106.6980,
            required_vehicle_types=["motorbike"],
        )
        self.assertIsNotNone(win1)
        self.assertEqual(win1.driver_id, "demo-driver-001")
        self.assertGreater(win1.score, 0.8)

        # 2. Concurrent call within lock TTL (5s) cannot double-assign demo-driver-001 -> falls back cleanly to demo-driver-003
        win2 = await dispatcher.select_best_driver(
            origin_lat=10.7726,
            origin_lng=106.6980,
            required_vehicle_types=["motorbike"],
        )
        self.assertIsNotNone(win2)
        self.assertEqual(win2.driver_id, "demo-driver-003")

    async def test_13_driver_rejection_reassignment_without_cancelling_customer_order(self) -> None:
        """Verifies driver rejection records exclusion, frees Redis lock, and re-assigns next optimal driver."""
        from services.common.domain.auto_dispatcher import DriverAutoDispatcher

        class StubHttpClient:
            def __init__(self, responses):
                self._responses = responses

            async def request(self, method, path, **kwargs):
                return self._responses.get(path)

        cache = RedisManager("redis://localhost:16379/0")
        dispatcher = DriverAutoDispatcher(
            map_client=StubHttpClient(
                {
                    "/api/map/drivers/nearby": {
                        "drivers": [
                            {"driver_id": "demo-driver-001", "vehicle_type": "motorbike", "distance_km": 0.3, "eta_minutes": 1.2, "latitude": 10.7731, "longitude": 106.6983},
                            {"driver_id": "demo-driver-003", "vehicle_type": "motorbike", "distance_km": 1.6, "eta_minutes": 3.8, "latitude": 10.7795, "longitude": 106.7065},
                        ]
                    }
                }
            ),
            user_client=StubHttpClient(
                {
                    "/api/users/drivers": [
                        {"user_id": "demo-driver-001", "vehicle_type": "motorbike", "license_plate": "59-X3 888.99", "status": "approved", "is_online": True},
                        {"user_id": "demo-driver-003", "vehicle_type": "motorbike", "license_plate": "59-C2 456.78", "status": "approved", "is_online": True},
                    ]
                }
            ),
            rating_client=StubHttpClient(
                {
                    "/api/ratings/summary/driver/demo-driver-001": {"average_stars": 5.0, "total_reviews": 50},
                    "/api/ratings/summary/driver/demo-driver-003": {"average_stars": 4.8, "total_reviews": 25},
                }
            ),
            cache_provider=cache,
        )

        # Ride release -> auto-reassign to demo-driver-003 without cancelling customer booking
        first = await dispatcher.select_best_driver(origin_lat=10.7726, origin_lng=106.6980, required_vehicle_types=["motorbike"])
        self.assertEqual(first.driver_id, "demo-driver-001")

        excluded = await dispatcher.record_rejection("ride:ride-101", "demo-driver-001")
        self.assertIn("demo-driver-001", excluded)
        # Redis lock on demo-driver-001 was released so another trip can use demo-driver-001 if needed
        self.assertTrue(await cache.acquire_lock("rideeat:dispatch:lock:demo-driver-001", value="other", ttl_seconds=2))
        await cache.delete("rideeat:dispatch:lock:demo-driver-001")

        second = await dispatcher.select_best_driver(
            origin_lat=10.7726,
            origin_lng=106.6980,
            required_vehicle_types=["motorbike"],
            excluded_driver_ids=excluded,
        )
        self.assertIsNotNone(second)
        self.assertEqual(second.driver_id, "demo-driver-003")

        # If demo-driver-003 also rejects, get_rejected_drivers accumulates both and returns None cleanly
        excluded = await dispatcher.record_rejection("ride:ride-101", "demo-driver-003")
        self.assertEqual(await dispatcher.get_rejected_drivers("ride:ride-101"), {"demo-driver-001", "demo-driver-003"})
        none_left = await dispatcher.select_best_driver(
            origin_lat=10.7726,
            origin_lng=106.6980,
            required_vehicle_types=["motorbike"],
            excluded_driver_ids=excluded,
        )
        self.assertIsNone(none_left)

    async def test_14_automatic_peak_hour_and_real_weather_surge(self) -> None:
        """Verifies automatic Vietnam peak hour detection (07:00-09:00 / 17:00-19:30 UTC+7) and real-only weather surge."""
        from datetime import timedelta
        import types

        ride_service_root = os.path.join(ROOT_DIR, "services", "ride-service")
        if ride_service_root in sys.path:
            sys.path.remove(ride_service_root)
        sys.path.insert(0, ride_service_root)

        # Reuse already-loaded ORM models & pricing to avoid duplicate SQLAlchemy Table('rides') registration
        app_pkg = types.ModuleType("app")
        app_pkg.__path__ = [os.path.join(ride_service_root, "app")]
        sys.modules["app"] = app_pkg
        sys.modules["app.models"] = ride_models
        sys.modules["app.pricing_strategy"] = ride_pricing

        def _load_sub(name: str, rel_path: str):
            spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT_DIR, rel_path))
            mod = importlib.util.module_from_spec(spec)
            sys.modules[name] = mod
            spec.loader.exec_module(mod)
            return mod

        _load_sub("app.ai_assistant", "services/ride-service/app/ai_assistant.py")
        _load_sub("app.repositories", "services/ride-service/app/repositories.py")
        _load_sub("app.schemas", "services/ride-service/app/schemas.py")
        _load_sub("app.weather_service", "services/ride-service/app/weather_service.py")
        _load_sub("app.websocket_manager", "services/ride-service/app/websocket_manager.py")
        ride_svc_mod = _load_sub("app.service", "services/ride-service/app/service.py")
        RideApp = ride_svc_mod.RideApplicationService
        vn_tz = timezone(timedelta(hours=7))

        # Peak hours: 07:30 VN, 08:59 VN, 17:00 VN, 19:29 VN
        self.assertTrue(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 7, 30, tzinfo=vn_tz)))
        self.assertTrue(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 8, 59, tzinfo=vn_tz)))
        self.assertTrue(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 17, 0, tzinfo=vn_tz)))
        self.assertTrue(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 19, 29, tzinfo=vn_tz)))

        # Off-peak hours: 06:59 VN, 09:00 VN, 11:30 VN, 19:30 VN
        self.assertFalse(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 6, 59, tzinfo=vn_tz)))
        self.assertFalse(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 9, 0, tzinfo=vn_tz)))
        self.assertFalse(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 11, 30, tzinfo=vn_tz)))
        self.assertFalse(RideApp.is_peak_hour_at(datetime(2026, 12, 2, 19, 30, tzinfo=vn_tz)))

        class StubWeatherService:
            def __init__(self, raining: bool):
                self._raining = raining

            async def get_area_weather(self, lat: float, lng: float, force_refresh: bool = False):
                return {"is_raining": self._raining, "weather_label": "RAIN" if self._raining else "CLEAR"}

        svc_rain = RideApp(
            repository=None,
            event_publisher=None,
            map_client=None,
            promo_client=None,
            ws_manager=None,
            ai_assistant=None,
            weather_service=StubWeatherService(raining=True),
        )
        # Peak + real rain => 1.2 * 1.25 = 1.5
        surge_both, _, is_rain, is_peak = await svc_rain._resolve_weather_and_surge(
            10.77, 106.69, scheduled_at=datetime(2026, 12, 2, 18, 0, tzinfo=vn_tz)
        )
        self.assertTrue(is_rain)
        self.assertTrue(is_peak)
        self.assertEqual(surge_both, 1.5)

        # Off-peak + clear weather => 1.0
        svc_clear = RideApp(
            repository=None,
            event_publisher=None,
            map_client=None,
            promo_client=None,
            ws_manager=None,
            ai_assistant=None,
            weather_service=StubWeatherService(raining=False),
        )
        surge_normal, _, is_rain2, is_peak2 = await svc_clear._resolve_weather_and_surge(
            10.77, 106.69, scheduled_at=datetime(2026, 12, 2, 11, 30, tzinfo=vn_tz)
        )
        self.assertFalse(is_rain2)
        self.assertFalse(is_peak2)
        self.assertEqual(surge_normal, 1.0)

    async def test_15_food_menu_cache_first_and_websocket_stock_push(self) -> None:
        """Verifies cache-first menu reads (zero DB query on cache hit) and WebSocket push on sold-out toggle."""
        import types

        food_root = os.path.join(ROOT_DIR, "services", "food-service")
        if food_root in sys.path:
            sys.path.remove(food_root)
        sys.path.insert(0, food_root)

        app_pkg = types.ModuleType("app")
        app_pkg.__path__ = [os.path.join(food_root, "app")]
        sys.modules["app"] = app_pkg
        sys.modules["app.models"] = food_models

        def _load_food_sub(name: str, rel_path: str):
            spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT_DIR, rel_path))
            mod = importlib.util.module_from_spec(spec)
            sys.modules[name] = mod
            spec.loader.exec_module(mod)
            return mod

        _load_food_sub("app.ai_recommender", "services/food-service/app/ai_recommender.py")
        _load_food_sub("app.repositories", "services/food-service/app/repositories.py")
        food_schemas = _load_food_sub("app.schemas", "services/food-service/app/schemas.py")
        food_svc_mod = _load_food_sub("app.service", "services/food-service/app/service.py")
        FoodApp = food_svc_mod.FoodApplicationService

        dish = food_models.MenuItem(
            id="dish-test-01",
            restaurant_id="rest-pho-thin-01",
            name="Pho Tai",
            description="",
            price=65000.0,
            category="Main",
            is_available=True,
        )
        dish.created_at = datetime.now(timezone.utc)
        dish.updated_at = datetime.now(timezone.utc)

        class ExplodingRestRepo:
            async def get_by_id_or_raise(self, _rid):
                raise AssertionError("Should not hit DB restaurant repo on Redis menu cache hit")

        class StubMenuRepo:
            async def get_by_id_or_raise(self, item_id):
                assert item_id == "dish-test-01"
                return dish

            async def save(self, item):
                return item

        class StubWsManager:
            def __init__(self):
                self.broadcasts = []

            async def broadcast_to_order(self, order_id: str, payload: dict) -> int:
                self.broadcasts.append((order_id, payload))
                return 1

        cache = RedisManager("redis://localhost:16379/0")
        await cache.set_json(
            FoodApp._menu_cache_key("rest-pho-thin-01"),
            [{"id": "dish-test-01", "name": "Pho Tai", "is_available": True}],
            ttl_seconds=600,
        )
        ws_mgr = StubWsManager()

        svc = FoodApp(
            order_repository=None,
            restaurant_repository=ExplodingRestRepo(),
            menu_repository=StubMenuRepo(),
            cache_provider=cache,
            cart_manager=food_svc_mod.RedisCartManager(cache),
            event_publisher=None,
            promo_client=None,
            ws_manager=ws_mgr,
            ai_recommender=None,
        )

        # 1. Cache-first: serves cached menu without touching ExplodingRestRepo
        cached_menu = await svc.get_restaurant_menu("rest-pho-thin-01")
        self.assertEqual(len(cached_menu), 1)
        self.assertTrue(cached_menu[0]["is_available"])

        # 2. Toggling sold-out invalidates Redis cache AND pushes WebSocket event to 'menu-stock'
        await svc.update_menu_item(
            "rest-pho-thin-01",
            "dish-test-01",
            food_schemas.UpdateMenuItemRequest(is_available=False),
        )
        self.assertIsNone(await cache.get_json(FoodApp._menu_cache_key("rest-pho-thin-01")))
        self.assertEqual(len(ws_mgr.broadcasts), 1)
        room, payload = ws_mgr.broadcasts[0]
        self.assertEqual(room, "menu-stock")
        self.assertEqual(payload["event"], "menu.stock_changed")
        self.assertEqual(payload["item_id"], "dish-test-01")
        self.assertFalse(payload["is_available"])


if __name__ == "__main__":
    unittest.main()
