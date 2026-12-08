"""Tests for Admin Control Center APIs: daily/weekly stats, promo toggle, and admin user/partner creation."""

import os
import sys
import unittest
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Dict, List, Optional

from fastapi import FastAPI
from fastapi.testclient import TestClient

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from services.common.contracts.enums import UserRole
from services.common.db.base import BaseORMModel
from services.common.domain.stats import VN_TZ, build_daily_weekly_stats
from services.common.exceptions import (
    BusinessRuleViolationException,
    ForbiddenAccessException,
    register_exception_handlers,
)
from services.common.security.firebase_auth import CurrentUser, FirebaseAuthVerifier, RequireRole


class _SyncSessionAsyncAdapter:
    """Adapter wrapping a synchronous SQLAlchemy Session for repository async unit tests."""

    def __init__(self, sync_session) -> None:
        self._s = sync_session

    def add(self, obj) -> None:
        self._s.add(obj)

    async def execute(self, stmt, *args, **kwargs):
        return self._s.execute(stmt, *args, **kwargs)

    async def commit(self) -> None:
        self._s.commit()

    async def rollback(self) -> None:
        self._s.rollback()

    async def flush(self) -> None:
        self._s.flush()

    async def refresh(self, obj) -> None:
        self._s.refresh(obj)


def _load_service(service_name: str, module_names: List[str], table_names: List[str]):
    """Load multiple modules from one service cleanly without SQLAlchemy MetaData table collisions."""
    service_dir = os.path.join(ROOT_DIR, "services", service_name)
    for tbl_name in table_names:
        existing = BaseORMModel.metadata.tables.get(tbl_name)
        if existing is not None:
            BaseORMModel.metadata.remove(existing)
    for key in list(sys.modules.keys()):
        if key == "app" or key.startswith("app."):
            sys.modules.pop(key, None)
    sys.path.insert(0, service_dir)
    try:
        modules = [__import__(f"app.{m}", fromlist=[m]) for m in module_names]
    finally:
        if service_dir in sys.path:
            sys.path.remove(service_dir)
        for key in list(sys.modules.keys()):
            if key == "app" or key.startswith("app."):
                sys.modules.pop(key, None)
    return modules


class _FakeVoucherRepo:
    def __init__(self) -> None:
        self._items: Dict[str, object] = {}

    async def get_by_code(self, code: str) -> Optional[object]:
        return self._items.get(code.upper().strip())

    async def list_active_vouchers(self) -> List[object]:
        return [v for v in self._items.values() if v.is_active]

    async def list_all_vouchers(self) -> List[object]:
        return list(self._items.values())

    async def save(self, entity: object) -> object:
        if getattr(entity, "id", None) is None:
            entity.id = f"v-{len(self._items) + 1}"
        now = datetime.now(timezone.utc)
        if getattr(entity, "created_at", None) is None:
            entity.created_at = now
        entity.updated_at = now
        self._items[entity.code] = entity
        return entity


class _FakeLoyaltyRepo:
    async def get_or_create(self, user_id: str):
        return SimpleNamespace(user_id=user_id, points=0, tier="bronze")


class _FakeAuthRepo:
    def __init__(self) -> None:
        self._users: Dict[str, object] = {}

    async def get_by_email(self, email: str):
        for u in self._users.values():
            if u.email.lower() == email.lower():
                return u
        return None

    async def get_by_phone(self, phone: str):
        for u in self._users.values():
            if u.phone and u.phone == phone:
                return u
        return None

    async def save(self, entity):
        now = datetime.now(timezone.utc)
        if getattr(entity, "created_at", None) is None:
            entity.created_at = now
        entity.updated_at = now
        self._users[entity.id] = entity
        return entity


class TestAdminManagement(unittest.IsolatedAsyncioTestCase):
    def test_daily_weekly_stats_utc_plus_7_aggregation(self) -> None:
        now_utc = datetime(2026, 12, 2, 3, 0, tzinfo=timezone.utc)
        records = [
            # 2026-12-01 17:30 UTC == 2026-12-02 00:30 +07:00 (Today in VN)
            SimpleNamespace(
                status="completed",
                final_price=45000.0,
                created_at=datetime(2026, 12, 1, 17, 30, tzinfo=timezone.utc),
            ),
            SimpleNamespace(
                status="cancelled",
                final_price=30000.0,
                created_at=datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc),
            ),
            SimpleNamespace(
                status="completed",
                final_price=55000.0,
                created_at=datetime(2026, 11, 29, 5, 0, tzinfo=timezone.utc),
            ),
            SimpleNamespace(
                status="completed",
                final_price=999000.0,
                created_at=datetime(2026, 11, 20, 5, 0, tzinfo=timezone.utc),
            ),
        ]

        stats = build_daily_weekly_stats(
            records,
            amount_attr="final_price",
            completed_status="completed",
            now_utc=now_utc,
        )

        self.assertEqual(stats["timezone"], "Asia/Ho_Chi_Minh")
        self.assertEqual(stats["today"]["date"], "2026-12-02")
        self.assertEqual(stats["today"]["total_count"], 2)
        self.assertEqual(stats["today"]["completed_count"], 1)
        self.assertEqual(stats["today"]["cancelled_count"], 1)
        self.assertEqual(stats["today"]["revenue_vnd"], 45000.0)
        self.assertEqual(stats["week"]["total_count"], 3)
        self.assertEqual(stats["week"]["completed_count"], 2)
        self.assertEqual(stats["week"]["revenue_vnd"], 100000.0)
        self.assertEqual(len(stats["daily_series"]), 7)
        self.assertEqual(stats["daily_series"][-1]["date"], now_utc.astimezone(VN_TZ).date().isoformat())

    async def test_promo_create_list_and_toggle_lifecycle(self) -> None:
        promo_schemas, promo_service_mod = _load_service(
            "promo-service",
            ["schemas", "service"],
            ["vouchers", "loyalty_accounts", "flash_sale_configs"],
        )

        service = promo_service_mod.PromoApplicationService(
            voucher_repository=_FakeVoucherRepo(),
            loyalty_repository=_FakeLoyaltyRepo(),
        )

        with self.assertRaises(BusinessRuleViolationException):
            await service.create_voucher(
                promo_schemas.CreateVoucherRequest(
                    code="BAD150",
                    title="Invalid 150%",
                    discount_type="percentage",
                    discount_value=150.0,
                )
            )

        created = await service.create_voucher(
            promo_schemas.CreateVoucherRequest(
                code=" tet2026 ",
                title="Ưu đãi Tết 2026",
                discount_type="percentage",
                discount_value=25.0,
                min_order_value=20000.0,
                max_discount=35000.0,
                usage_limit=100,
            )
        )
        self.assertEqual(created.code, "TET2026")
        self.assertTrue(created.is_active)

        toggled_off = await service.update_voucher(
            "tet2026",
            promo_schemas.UpdateVoucherRequest(is_active=False),
        )
        self.assertFalse(toggled_off.is_active)
        self.assertEqual(len(await service.list_vouchers()), 0)
        self.assertEqual(len(await service.list_all_vouchers()), 1)

        with self.assertRaises(BusinessRuleViolationException):
            await service.apply_voucher(
                promo_schemas.ApplyVoucherRequest(code="TET2026", order_amount=100000.0)
            )

        await service.update_voucher("TET2026", promo_schemas.UpdateVoucherRequest(is_active=True))
        applied = await service.apply_voucher(
            promo_schemas.ApplyVoucherRequest(code="TET2026", order_amount=100000.0, consume_voucher=False)
        )
        self.assertEqual(applied.discount_amount, 25000.0)

    async def test_admin_create_user_across_roles(self) -> None:
        auth_schemas, auth_service_mod = _load_service(
            "auth-service",
            ["schemas", "service"],
            ["user_accounts"],
        )

        service = auth_service_mod.AuthApplicationService(
            repository=_FakeAuthRepo(),
            auth_verifier=FirebaseAuthVerifier(),
        )

        driver_acc = await service.admin_create_user(
            auth_schemas.RegisterRequest(
                email="newdriver@rideeat.vn",
                phone="0909888777",
                full_name="Nguyễn Văn Tài",
                password="Password123!",
                role="driver",
            )
        )
        self.assertEqual(driver_acc.role, "driver")
        self.assertEqual(driver_acc.email, "newdriver@rideeat.vn")

        rest_acc = await service.admin_create_user(
            auth_schemas.RegisterRequest(
                email="newquan@rideeat.vn",
                phone="0909888666",
                full_name="Quán Phở Mới",
                password="Password123!",
                role="restaurant",
            )
        )
        self.assertEqual(rest_acc.role, "restaurant")

        with self.assertRaises(BusinessRuleViolationException):
            await service.admin_create_user(
                auth_schemas.RegisterRequest(
                    email="newdriver@rideeat.vn",
                    full_name="Duplicate Email",
                    password="Password123!",
                    role="customer",
                )
            )

        with self.assertRaises(ForbiddenAccessException):
            await service.register(
                auth_schemas.RegisterRequest(
                    email="attacker-admin@rideeat.vn",
                    full_name="Fake Admin",
                    password="Password123!",
                    role="admin",
                )
            )

    async def test_admin_rbac_enforced_on_endpoints(self) -> None:
        guard = RequireRole(UserRole.ADMIN)
        customer = CurrentUser(uid="cust-1", email="c@rideeat.vn", role=UserRole.CUSTOMER)
        with self.assertRaises(ForbiddenAccessException):
            await guard(customer)

        verifier = FirebaseAuthVerifier()
        customer_token = verifier.create_signed_token("cust-1", "c@rideeat.vn", "customer", "Cust")
        headers = {"Authorization": f"Bearer {customer_token}"}

        (ride_routes,) = _load_service(
            "ride-service",
            ["routes"],
            ["rides", "ride_messages", "vehicle_pricing_configs"],
        )
        ride_app = FastAPI()
        register_exception_handlers(ride_app)
        ride_app.include_router(ride_routes.router)
        ride_app.dependency_overrides[ride_routes.get_db_session] = lambda: None
        ride_client = TestClient(ride_app)
        self.assertEqual(ride_client.get("/api/rides/admin/stats", headers=headers).status_code, 403)
        self.assertEqual(
            ride_client.put(
                "/api/rides/pricing/motorbike",
                json={"base_fare": 20000.0, "per_km_rate": 5000.0, "per_minute_rate": 400.0},
                headers=headers,
            ).status_code,
            403,
        )

        (promo_routes,) = _load_service("promo-service", ["routes"], ["vouchers", "loyalty_accounts", "flash_sale_configs"])
        promo_app = FastAPI()
        register_exception_handlers(promo_app)
        promo_app.include_router(promo_routes.router)
        promo_client = TestClient(promo_app)
        self.assertEqual(promo_client.get("/api/promos/admin/vouchers", headers=headers).status_code, 403)
        self.assertEqual(
            promo_client.patch("/api/promos/vouchers/GIAM20", json={"is_active": False}, headers=headers).status_code,
            403,
        )

        (auth_routes,) = _load_service("auth-service", ["routes"], ["user_accounts"])
        auth_app = FastAPI()
        register_exception_handlers(auth_app)
        auth_app.include_router(auth_routes.router)
        auth_client = TestClient(auth_app)
        self.assertEqual(
            auth_client.post(
                "/api/auth/admin/users",
                json={
                    "email": "x@rideeat.vn",
                    "full_name": "Test User",
                    "password": "Password123!",
                    "role": "customer",
                },
                headers=headers,
            ).status_code,
            403,
        )
        self.assertEqual(auth_client.get("/api/auth/users").status_code, 401)
        self.assertEqual(auth_client.get("/api/auth/users", headers=headers).status_code, 403)
        self.assertEqual(
            auth_client.get(
                "/api/auth/users",
                headers={"X-User-ID": "spoof-admin", "X-User-Role": "admin"},
            ).status_code,
            401,
        )

        (food_routes,) = _load_service(
            "food-service",
            ["routes"],
            ["restaurants", "menu_items", "food_orders", "food_delivery_pricing_configs"],
        )
        food_app = FastAPI()
        register_exception_handlers(food_app)
        food_app.include_router(food_routes.router)
        food_client = TestClient(food_app)
        self.assertEqual(food_client.get("/api/food/admin/stats", headers=headers).status_code, 403)
        food_app.dependency_overrides[food_routes.get_food_service] = lambda: None
        self.assertEqual(
            food_client.post(
                "/api/food/restaurants",
                json={
                    "name": "Quan A",
                    "address": "123 Le Loi",
                    "latitude": 10.77,
                    "longitude": 106.7,
                    "category": "Pho",
                    "owner_id": "other-owner",
                },
                headers=headers,
            ).status_code,
            403,
        )

    async def test_food_admin_stats_counts_completed_orders(self) -> None:
        (_, food_svc_mod) = _load_service(
            "food-service",
            ["models", "service"],
            ["restaurants", "menu_items", "food_orders", "food_delivery_pricing_configs"],
        )
        now_utc = datetime.now(timezone.utc)

        class _StubOrderRepo:
            async def list_since(self, cutoff):
                return [
                    SimpleNamespace(status="completed", total_amount=85000.0, created_at=now_utc),
                    SimpleNamespace(status="cancelled", total_amount=40000.0, created_at=now_utc),
                    SimpleNamespace(status="delivering", total_amount=55000.0, created_at=now_utc),
                ]

        service = food_svc_mod.FoodApplicationService(
            order_repository=_StubOrderRepo(),
            restaurant_repository=None,
            menu_repository=None,
            cache_provider=None,
            cart_manager=None,
            event_publisher=None,
            promo_client=None,
            ws_manager=None,
            ai_recommender=None,
            auto_dispatcher=None,
        )
        stats = await service.get_admin_stats()
        self.assertEqual(stats["today"]["total_count"], 3)
        self.assertEqual(stats["today"]["completed_count"], 1)
        self.assertEqual(stats["today"]["cancelled_count"], 1)
        self.assertEqual(stats["today"]["revenue_vnd"], 85000.0)

    async def test_merchant_and_driver_real_revenue_stats(self) -> None:
        from datetime import timedelta

        (_, food_svc_mod) = _load_service(
            "food-service",
            ["models", "service"],
            ["restaurants", "menu_items", "food_orders", "food_delivery_pricing_configs"],
        )
        now_utc = datetime.now(timezone.utc)
        yesterday_utc = now_utc - timedelta(days=2)

        class _StubRestRepo:
            async def list_ids_by_owner(self, owner_id: str) -> List[str]:
                return ["rest-pho-thin-01"] if owner_id == "demo-restaurant-001" else []

        class _StubFoodRepo:
            async def list_all_by_restaurants(self, restaurant_ids: List[str], limit: int = 2000):
                return [
                    SimpleNamespace(status="completed", subtotal=65000.0, total_amount=80000.0, delivery_fee=15000.0, created_at=now_utc),
                    SimpleNamespace(status="completed", subtotal=40000.0, total_amount=55000.0, delivery_fee=15000.0, created_at=yesterday_utc),
                    SimpleNamespace(status="pending", subtotal=90000.0, total_amount=105000.0, delivery_fee=15000.0, created_at=now_utc),
                    SimpleNamespace(status="cancelled", subtotal=30000.0, total_amount=45000.0, delivery_fee=15000.0, created_at=now_utc),
                ]

            async def list_all_by_driver(self, driver_id: str, limit: int = 2000):
                return [
                    SimpleNamespace(status="completed", subtotal=65000.0, total_amount=80000.0, delivery_fee=18000.0, created_at=now_utc),
                    SimpleNamespace(status="completed", subtotal=50000.0, total_amount=70000.0, delivery_fee=20000.0, created_at=yesterday_utc),
                    SimpleNamespace(status="delivering", subtotal=30000.0, total_amount=45000.0, delivery_fee=15000.0, created_at=now_utc),
                ]

        food_service = food_svc_mod.FoodApplicationService(
            order_repository=_StubFoodRepo(),
            restaurant_repository=_StubRestRepo(),
            menu_repository=None,
            cache_provider=None,
            cart_manager=None,
            event_publisher=None,
            promo_client=None,
            ws_manager=None,
            ai_recommender=None,
            auto_dispatcher=None,
        )
        m_stats = await food_service.get_merchant_stats("demo-restaurant-001", "restaurant")
        self.assertEqual(m_stats["today"]["revenue_vnd"], 58500.0)
        self.assertEqual(m_stats["today"]["gross_total_vnd"], 80000.0)
        self.assertEqual(m_stats["today"]["completed_count"], 1)
        self.assertEqual(m_stats["all_time"]["revenue_vnd"], 94500.0)
        self.assertEqual(m_stats["all_time"]["completed_count"], 2)
        self.assertEqual(m_stats["all_time"]["completion_rate_pct"], 66.7)

        d_food_stats = await food_service.get_driver_stats("demo-driver-001")
        self.assertEqual(d_food_stats["today"]["income_vnd"], 16200.0)
        self.assertEqual(d_food_stats["today"]["completed_count"], 1)
        self.assertEqual(d_food_stats["all_time"]["income_vnd"], 34200.0)
        self.assertEqual(d_food_stats["all_time"]["completed_count"], 2)

        (_, ride_svc_mod) = _load_service(
            "ride-service",
            ["models", "service"],
            ["rides", "ride_messages", "vehicle_pricing_configs"],
        )

        class _StubRideRepo:
            async def list_all_by_driver(self, driver_id: str, limit: int = 2000):
                return [
                    SimpleNamespace(status="completed", final_price=50000.0, estimated_price=50000.0, created_at=now_utc),
                    SimpleNamespace(status="completed", final_price=100000.0, estimated_price=100000.0, created_at=yesterday_utc),
                    SimpleNamespace(status="cancelled", final_price=40000.0, estimated_price=40000.0, created_at=now_utc),
                ]

        ride_service = ride_svc_mod.RideApplicationService(
            repository=_StubRideRepo(),
            event_publisher=None,
            map_client=None,
            promo_client=None,
            ws_manager=None,
            ai_assistant=None,
        )
        d_ride_stats = await ride_service.get_driver_stats("demo-driver-001")
        self.assertEqual(d_ride_stats["today"]["income_vnd"], 40000.0)
        self.assertEqual(d_ride_stats["today"]["completed_count"], 1)
        self.assertEqual(d_ride_stats["all_time"]["income_vnd"], 120000.0)
        self.assertEqual(d_ride_stats["all_time"]["completed_count"], 2)

    async def test_food_multi_tenant_isolation_and_restaurant_name(self) -> None:
        """Abuse Case: Restaurant B cannot view, confirm, prepare, or cancel Restaurant A's orders."""
        food_models, food_schemas, food_routes = _load_service(
            "food-service",
            ["models", "schemas", "routes"],
            ["restaurants", "menu_items", "food_orders", "food_delivery_pricing_configs"],
        )

        order_a = food_models.FoodOrder(
            id="ord-rest-a-01",
            customer_id="cust-01",
            restaurant_id="rest-pho-thin-01",
            restaurant_name="Phở Thìn & Bún Bò Huế Gia Truyền",
            items_json="[]",
            subtotal=65000.0,
            delivery_fee=15000.0,
            discount_amount=0.0,
            total_amount=80000.0,
            delivery_address="Quận 1",
            delivery_lat=10.77,
            delivery_lng=106.69,
            status="pending",
            payment_method="wallet",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )

        class _StubRestRepo:
            async def list_ids_by_owner(self, owner_id: str) -> List[str]:
                if owner_id == "demo-restaurant-001":
                    return ["rest-pho-thin-01"]
                if owner_id == "demo-restaurant-002":
                    return ["rest-com-tam-02"]
                return []

        class _StubFoodService:
            def __init__(self) -> None:
                self._restaurant_repo = _StubRestRepo()

            async def get_order(self, order_id: str, retry_auto_dispatch: bool = False):
                return order_a

            async def list_orders_for_user(self, user_id: str, role: str, restaurant_id=None, skip=0, limit=50):
                if role == "restaurant" and restaurant_id == "rest-pho-thin-01":
                    return []
                return [order_a]

        app = FastAPI()
        register_exception_handlers(app)
        app.include_router(food_routes.router)
        app.dependency_overrides[food_routes.get_food_service] = lambda: _StubFoodService()
        verifier = FirebaseAuthVerifier()
        token_a = verifier.create_signed_token(uid="demo-restaurant-001", email="rest1@rideeat.vn", role="restaurant")
        token_b = verifier.create_signed_token(uid="demo-restaurant-002", email="rest2@rideeat.vn", role="restaurant")
        client = TestClient(app)

        # Restaurant A can read its own order and gets both restaurant_id & restaurant_name
        res_a = client.get(f"/api/food/orders/{order_a.id}", headers={"Authorization": f"Bearer {token_a}"})
        self.assertEqual(res_a.status_code, 200)
        body_a = res_a.json()
        self.assertEqual(body_a["restaurant_id"], "rest-pho-thin-01")
        self.assertEqual(body_a["restaurant_name"], "Phở Thìn & Bún Bò Huế Gia Truyền")

        # Restaurant B is blocked (403) across GET, list?restaurant_id, confirm, prepare, and cancel
        headers_b = {"Authorization": f"Bearer {token_b}"}
        self.assertEqual(client.get(f"/api/food/orders/{order_a.id}", headers=headers_b).status_code, 403)
        self.assertEqual(client.get("/api/food/orders?restaurant_id=rest-pho-thin-01", headers=headers_b).status_code, 403)
        self.assertEqual(client.post(f"/api/food/orders/{order_a.id}/confirm", headers=headers_b).status_code, 403)
        self.assertEqual(client.post(f"/api/food/orders/{order_a.id}/prepare", headers=headers_b).status_code, 403)
        self.assertEqual(client.post(f"/api/food/orders/{order_a.id}/cancel", json={"reason": "Hack"}, headers=headers_b).status_code, 403)

    async def test_db_vehicle_pricing_persistence(self) -> None:
        """Verifies VehiclePricingRepository persists base fares in DB and RidePricingFactory uses them."""
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session

        ride_models, ride_pricing, ride_repos = _load_service(
            "ride-service",
            ["models", "pricing_strategy", "repositories"],
            ["rides", "ride_messages", "vehicle_pricing_configs"],
        )
        orig_overrides = dict(ride_pricing.RidePricingFactory._OVERRIDES)
        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        ride_models.VehiclePricingConfig.__table__.create(engine)

        class _AsyncSessionAdapter:
            def __init__(self, sync_session: Session) -> None:
                self._s = sync_session

            def add(self, obj) -> None:
                self._s.add(obj)

            async def execute(self, stmt, *args, **kwargs):
                return self._s.execute(stmt, *args, **kwargs)

            async def commit(self) -> None:
                self._s.commit()

            async def flush(self) -> None:
                self._s.flush()

            async def refresh(self, obj) -> None:
                self._s.refresh(obj)

        sync_session = Session(engine)
        try:
            repo = ride_repos.VehiclePricingRepository(_AsyncSessionAdapter(sync_session))
            seeded = await repo.seed_defaults()
            self.assertEqual([r.vehicle_type for r in seeded], ["motorbike", "car_4", "car_7", "luxury"])

            updated = await repo.upsert_pricing(
                vehicle_type="motorbike",
                base_fare=18000.0,
                per_km_rate=5000.0,
                per_minute_rate=400.0,
                updated_by="demo-admin-001",
            )
            self.assertEqual(updated.base_fare, 18000.0)
            self.assertEqual(updated.updated_by, "demo-admin-001")

            reloaded = await repo.get_by_vehicle_type("motorbike")
            self.assertIsNotNone(reloaded)
            ride_pricing.RidePricingFactory.load_overrides(
                {
                    "motorbike": {
                        "base_fare": reloaded.base_fare,
                        "per_km_rate": reloaded.per_km_rate,
                        "per_minute_rate": reloaded.per_minute_rate,
                    }
                }
            )
            strat = ride_pricing.RidePricingFactory.create_strategy("motorbike", surge_multiplier=1.0)
            # 18,000 + 2*5,000 + 5*400 = 30,000 VND
            self.assertEqual(strat.calculate_fare(2.0, 5.0), 30000.0)
        finally:
            sync_session.close()
            ride_pricing.RidePricingFactory._OVERRIDES = orig_overrides
            engine.dispose()

    async def test_vehicle_pricing_bounds_validation_and_reset(self) -> None:
        """Verifies VN market Min-Max bounds block excessive vehicle base rates and support reset."""
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from sqlalchemy.pool import StaticPool

        ride_models, ride_pricing, ride_repos, ride_routes = _load_service(
            "ride-service",
            ["models", "pricing_strategy", "repositories", "routes"],
            ["rides", "ride_messages", "vehicle_pricing_configs"],
        )
        orig_overrides = dict(ride_pricing.RidePricingFactory._OVERRIDES)
        engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        ride_models.VehiclePricingConfig.__table__.create(engine)
        sync_session = Session(engine)
        try:
            # 1. Domain validation rejects predatory or below-floor pricing
            with self.assertRaises(BusinessRuleViolationException):
                ride_pricing.RidePricingFactory.validate_pricing_bounds(
                    "motorbike", base_fare=999999.0, per_km_rate=4500.0, per_minute_rate=300.0
                )
            with self.assertRaises(BusinessRuleViolationException):
                ride_pricing.RidePricingFactory.validate_pricing_bounds(
                    "motorbike", base_fare=12000.0, per_km_rate=500.0, per_minute_rate=300.0
                )
            with self.assertRaises(BusinessRuleViolationException):
                ride_pricing.RidePricingFactory.validate_pricing_bounds(
                    "car_4", base_fare=25000.0, per_km_rate=11000.0, per_minute_rate=500.0, max_surge_multiplier=4.5
                )

            # 2. HTTP route returns 422 on out-of-bounds update even when authenticated as Admin
            app = FastAPI()
            register_exception_handlers(app)
            app.include_router(ride_routes.router)
            app.dependency_overrides[ride_routes.get_db_session] = lambda: _SyncSessionAsyncAdapter(sync_session)
            verifier = FirebaseAuthVerifier()
            admin_token = verifier.create_signed_token("adm-1", "a@rideeat.vn", "admin")
            client = TestClient(app)

            get_res = client.get("/api/rides/pricing")
            self.assertEqual(get_res.status_code, 200)
            self.assertEqual(len(get_res.json()), 4)

            bad_res = client.put(
                "/api/rides/pricing/motorbike",
                json={"base_fare": 500000.0, "per_km_rate": 4500.0, "per_minute_rate": 300.0},
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(bad_res.status_code, 422)

            # 3. Valid update + HTTP POST /api/rides/pricing/reset restores defaults
            repo = ride_repos.VehiclePricingRepository(_SyncSessionAsyncAdapter(sync_session))
            await repo.upsert_pricing(
                vehicle_type="car_4",
                base_fare=30000.0,
                per_km_rate=12000.0,
                per_minute_rate=700.0,
                min_fare=32000.0,
                max_surge_multiplier=2.2,
                updated_by="adm-1",
            )
            reset_res = client.post(
                "/api/rides/pricing/reset",
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(reset_res.status_code, 200)
            car4 = next(r for r in reset_res.json() if r["vehicle_type"] == "car_4")
            self.assertEqual(car4["base_fare"], 25000.0)
            self.assertEqual(car4["max_surge_multiplier"], 2.5)
        finally:
            sync_session.close()
            ride_pricing.RidePricingFactory._OVERRIDES = orig_overrides
            engine.dispose()

    async def test_food_delivery_pricing_db_bounds_and_numeric_pin(self) -> None:
        """Verifies DB food delivery pricing, VN market Min-Max bounds, Admin RBAC, and digits-only pickup PIN."""
        import re
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session

        food_models, food_repos, food_schemas, food_routes = _load_service(
            "food-service",
            ["models", "repositories", "schemas", "routes"],
            ["restaurants", "menu_items", "food_orders", "food_delivery_pricing_configs"],
        )

        # 1. Numeric-only 4-digit pickup PIN invariant across arbitrary UUIDs & schema serialization
        for oid in ("fbba6336-ada9-4db6-ac79-b53f9b891b77", "ord-123", ""):
            pin = food_models.derive_numeric_pickup_pin(oid)
            self.assertRegex(pin, r"^\d{4}$")
        self.assertEqual(
            food_models.derive_numeric_pickup_pin("fbba6336-ada9-4db6-ac79-b53f9b891b77"),
            food_models.derive_numeric_pickup_pin("fbba6336-ada9-4db6-ac79-b53f9b891b77"),
        )
        sample_order = food_models.FoodOrder(
            id="fbba6336-ada9-4db6-ac79-b53f9b891b77",
            customer_id="cust-1",
            restaurant_id="rest-1",
            restaurant_name="Phở Thìn",
            items_json="[]",
            subtotal=50000.0,
            delivery_fee=15000.0,
            discount_amount=0.0,
            total_amount=65000.0,
            delivery_address="Quận 1",
            delivery_lat=10.77,
            delivery_lng=106.7,
            status="confirmed",
            payment_method="wallet",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        serialized_order = food_schemas.FoodOrderResponse.model_validate(sample_order)
        self.assertRegex(serialized_order.pickup_pin, r"^\d{4}$")
        self.assertEqual(
            serialized_order.pickup_pin,
            food_models.derive_numeric_pickup_pin("fbba6336-ada9-4db6-ac79-b53f9b891b77"),
        )

        # 2. DB persistence + Min-Max bounds + fee formula
        from sqlalchemy.pool import StaticPool

        engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        food_models.FoodDeliveryPricingConfig.__table__.create(engine)
        sync_session = Session(engine)
        try:
            repo = food_repos.FoodDeliveryPricingRepository(_SyncSessionAsyncAdapter(sync_session))
            cfg = await repo.get_or_seed_default()
            self.assertEqual(cfg.base_delivery_fee, 15000.0)
            self.assertEqual(cfg.calculate_delivery_fee(distance_km=2.0, subtotal=80000.0), 15000.0)

            with self.assertRaises(BusinessRuleViolationException):
                await repo.update_config({"base_delivery_fee": 90000.0}, updated_by="adm-1")
            with self.assertRaises(BusinessRuleViolationException):
                await repo.update_config(
                    {"min_delivery_fee": 24000.0, "base_delivery_fee": 15000.0}, updated_by="adm-1"
                )

            updated = await repo.update_config(
                {
                    "base_delivery_fee": 18000.0,
                    "base_distance_km": 2.0,
                    "per_km_rate": 5000.0,
                    "min_delivery_fee": 16000.0,
                    "max_delivery_fee": 45000.0,
                    "small_order_threshold": 50000.0,
                    "small_order_fee": 3000.0,
                    "peak_weather_surcharge": 2000.0,
                },
                updated_by="adm-1",
            )
            # 4km small order (35k): 18k + 2*5k + 2k (peak) + 3k (small) = 33,000 VND
            self.assertEqual(updated.calculate_delivery_fee(distance_km=4.0, subtotal=35000.0), 33000.0)
            # 20km capped at max_delivery_fee = 45,000 VND
            self.assertEqual(updated.calculate_delivery_fee(distance_km=20.0, subtotal=120000.0), 45000.0)

            # 3. Admin RBAC on PUT /api/food/pricing/delivery
            app = FastAPI()
            register_exception_handlers(app)
            app.include_router(food_routes.router)
            app.dependency_overrides[food_routes.get_db_session] = lambda: _SyncSessionAsyncAdapter(sync_session)
            verifier = FirebaseAuthVerifier()
            cust_token = verifier.create_signed_token("cust-1", "c@rideeat.vn", "customer")
            admin_token = verifier.create_signed_token("adm-1", "a@rideeat.vn", "admin")
            client = TestClient(app)

            get_food_res = client.get("/api/food/pricing/delivery")
            self.assertEqual(get_food_res.status_code, 200)
            self.assertEqual(get_food_res.json()["max_delivery_fee"], 45000.0)

            self.assertEqual(
                client.put(
                    "/api/food/pricing/delivery",
                    json={"base_delivery_fee": 16000.0},
                    headers={"Authorization": f"Bearer {cust_token}"},
                ).status_code,
                403,
            )
            ok_res = client.put(
                "/api/food/pricing/delivery",
                json={"base_delivery_fee": 17000.0},
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(ok_res.status_code, 200)
            self.assertEqual(ok_res.json()["base_delivery_fee"], 17000.0)

            reset_food_res = client.post(
                "/api/food/pricing/delivery/reset",
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(reset_food_res.status_code, 200)
            self.assertEqual(reset_food_res.json()["base_delivery_fee"], 15000.0)
        finally:
            sync_session.close()
            engine.dispose()

    async def test_pricing_invariants_promo_guard_food_redis_and_flash_sale_db(self) -> None:
        """Verifies cross-field min_fare >= base_fare, Luxury clamp, ride 4xx promo guard, food Redis fallback, and DB Flash Sale."""
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from sqlalchemy.pool import StaticPool
        from services.common.exceptions import ExternalServiceException

        # 1. Ride pricing cross-field invariant (min_fare >= base_fare) + Luxury min_fare clamp + partial luxury PUT
        ride_models, ride_pricing, ride_repos, ride_routes, ride_service_mod = _load_service(
            "ride-service",
            ["models", "pricing_strategy", "repositories", "routes", "service"],
            ["rides", "ride_messages", "vehicle_pricing_configs"],
        )
        orig_overrides = dict(ride_pricing.RidePricingFactory._OVERRIDES)
        ride_engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        ride_models.VehiclePricingConfig.__table__.create(ride_engine)
        ride_session = Session(ride_engine)
        try:
            with self.assertRaises(BusinessRuleViolationException):
                ride_pricing.RidePricingFactory.validate_pricing_bounds(
                    "motorbike", base_fare=20000.0, min_fare=12000.0
                )

            ride_pricing.RidePricingFactory.update_pricing_config(
                "luxury",
                base_fare=50000.0,
                per_km_rate=18000.0,
                per_minute_rate=500.0,
                min_fare=130000.0,
            )
            lux_strat = ride_pricing.RidePricingFactory.create_strategy("luxury", surge_multiplier=1.0)
            self.assertEqual(lux_strat.calculate_fare(1.0, 2.0), 130000.0)

            app = FastAPI()
            register_exception_handlers(app)
            app.include_router(ride_routes.router)
            app.dependency_overrides[ride_routes.get_db_session] = lambda: _SyncSessionAsyncAdapter(ride_session)
            verifier = FirebaseAuthVerifier()
            admin_token = verifier.create_signed_token("adm-1", "a@rideeat.vn", "admin")
            client = TestClient(app)

            bad_cross = client.put(
                "/api/rides/pricing/motorbike",
                json={"base_fare": 20000.0, "min_fare": 12000.0},
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(bad_cross.status_code, 422)

            lux_partial = client.put(
                "/api/rides/pricing/luxury",
                json={"base_fare": 45000.0},
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(lux_partial.status_code, 200)
            self.assertGreaterEqual(lux_partial.json()["min_fare"], 50000.0)

            # 2. RideApplicationService._resolve_promo_discount must NOT fall back to hardcoded 20% on 4xx promo error
            class _RejectingPromoClient:
                async def request(self, **kwargs):
                    raise ExternalServiceException("promo-service", "Client error 422: Voucher inactive")

            ride_svc = ride_service_mod.RideApplicationService(
                repository=ride_repos.RideRepository(_SyncSessionAsyncAdapter(ride_session)),
                event_publisher=None,
                map_client=None,
                promo_client=_RejectingPromoClient(),
                ws_manager=None,
                ai_assistant=None,
            )
            est_disc = await ride_svc._resolve_promo_discount("GIAM20", 100000.0, "cust-1", consume_voucher=False)
            self.assertEqual(est_disc, 0.0)
            with self.assertRaises(BusinessRuleViolationException):
                await ride_svc._resolve_promo_discount("GIAM20", 100000.0, "cust-1", consume_voucher=True)
        finally:
            ride_session.close()
            ride_pricing.RidePricingFactory._OVERRIDES = orig_overrides
            ride_engine.dispose()

        # 3. FoodApplicationService._compute_delivery_fee reads Redis cache when DB repo is unavailable
        (food_service_mod,) = _load_service(
            "food-service",
            ["service"],
            ["restaurants", "menu_items", "food_orders", "food_delivery_pricing_configs"],
        )

        class _FakeRedisCache:
            def __init__(self, data):
                self._data = data

            async def get_json(self, key):
                return self._data.get(key)

        food_svc = food_service_mod.FoodApplicationService(
            order_repository=None,
            restaurant_repository=None,
            menu_repository=None,
            cache_provider=_FakeRedisCache(
                {
                    "food:pricing:delivery": {
                        "base_delivery_fee": 20000.0,
                        "base_distance_km": 2.0,
                        "per_km_rate": 6000.0,
                        "min_delivery_fee": 20000.0,
                        "max_delivery_fee": 70000.0,
                        "small_order_threshold": 50000.0,
                        "small_order_fee": 3000.0,
                        "peak_weather_surcharge": 0.0,
                    }
                }
            ),
            cart_manager=None,
            event_publisher=None,
            promo_client=None,
            ws_manager=None,
            ai_recommender=None,
            delivery_pricing_repo=None,
        )
        # 4km, 35k subtotal: 20,000 + (4-2)*6,000 + 3,000 small order = 35,000 VND
        self.assertEqual(await food_svc._compute_delivery_fee(distance_km=4.0, subtotal=35000.0), 35000.0)

        # 4. PromoApplicationService Flash Sale persists in SQLite/PostgreSQL across empty Redis cache
        promo_models, promo_repos, promo_schemas, promo_service_mod = _load_service(
            "promo-service",
            ["models", "repositories", "schemas", "service"],
            ["vouchers", "loyalty_accounts", "flash_sale_configs"],
        )
        promo_engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        promo_models.FlashSaleConfig.__table__.create(promo_engine)
        promo_session = Session(promo_engine)
        try:
            class _EmptyRedis:
                def __init__(self):
                    self.store = {}

                async def get_json(self, key):
                    return self.store.get(key)

                async def set_json(self, key, value, ttl_seconds=0):
                    self.store[key] = value

            redis_cache = _EmptyRedis()
            flash_repo = promo_repos.FlashSaleConfigRepository(_SyncSessionAsyncAdapter(promo_session))
            promo_svc = promo_service_mod.PromoApplicationService(
                voucher_repository=_FakeVoucherRepo(),
                loyalty_repository=_FakeLoyaltyRepo(),
                cache_provider=redis_cache,
                flash_sale_repository=flash_repo,
            )
            await promo_svc.activate_flash_sale(
                promo_schemas.FlashSaleConfigRequest(
                    campaign_name="Flash Weekend DB",
                    voucher_code="TET2026",
                    bonus_discount_percent=40.0,
                    ttl_seconds=1200,
                )
            )
            redis_cache.store.clear()  # Simulate Redis restart/eviction
            restored = await promo_svc.get_active_flash_sale()
            self.assertTrue(restored["active"])
            self.assertEqual(restored["campaign_name"], "Flash Weekend DB")
            self.assertEqual(restored["voucher_code"], "TET2026")
        finally:
            promo_session.close()
            promo_engine.dispose()


if __name__ == "__main__":
    unittest.main()
