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
            ["vouchers", "loyalty_accounts"],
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

    async def test_admin_rbac_enforced_on_endpoints(self) -> None:
        guard = RequireRole(UserRole.ADMIN)
        customer = CurrentUser(uid="cust-1", email="c@rideeat.vn", role=UserRole.CUSTOMER)
        with self.assertRaises(ForbiddenAccessException):
            await guard(customer)

        verifier = FirebaseAuthVerifier()
        customer_token = verifier.create_signed_token("cust-1", "c@rideeat.vn", "customer", "Cust")
        headers = {"Authorization": f"Bearer {customer_token}"}

        (ride_routes,) = _load_service("ride-service", ["routes"], ["rides", "ride_messages"])
        ride_app = FastAPI()
        register_exception_handlers(ride_app)
        ride_app.include_router(ride_routes.router)
        self.assertEqual(TestClient(ride_app).get("/api/rides/admin/stats", headers=headers).status_code, 403)

        (promo_routes,) = _load_service("promo-service", ["routes"], ["vouchers", "loyalty_accounts"])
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
            ["restaurants", "menu_items", "food_orders"],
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
            ["restaurants", "menu_items", "food_orders"],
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
            ["restaurants", "menu_items", "food_orders"],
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
        self.assertEqual(m_stats["today"]["revenue_vnd"], 65000.0)
        self.assertEqual(m_stats["today"]["gross_total_vnd"], 80000.0)
        self.assertEqual(m_stats["today"]["completed_count"], 1)
        self.assertEqual(m_stats["all_time"]["revenue_vnd"], 105000.0)
        self.assertEqual(m_stats["all_time"]["completed_count"], 2)
        self.assertEqual(m_stats["all_time"]["completion_rate_pct"], 66.7)

        d_food_stats = await food_service.get_driver_stats("demo-driver-001")
        self.assertEqual(d_food_stats["today"]["income_vnd"], 18000.0)
        self.assertEqual(d_food_stats["today"]["completed_count"], 1)
        self.assertEqual(d_food_stats["all_time"]["income_vnd"], 38000.0)
        self.assertEqual(d_food_stats["all_time"]["completed_count"], 2)

        (_, ride_svc_mod) = _load_service(
            "ride-service",
            ["models", "service"],
            ["rides", "ride_messages"],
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


if __name__ == "__main__":
    unittest.main()
