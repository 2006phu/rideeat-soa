"""Integration and Unit Test Suite for Step 4 Services: Payment, Promo, Notification & Rating.

Verifies:
1. Polymorphic Payment Gateway Strategies & Adapters (Cash, Wallet, MockGateway, VNPay, MoMo, CreditCard).
2. Encapsulated Wallet Ledger with Invariant Enforcement (deposit, debit, InsufficientBalanceException).
3. Payment Transaction Lifecycle & Strongly Typed Kafka Event Contract Serialization.
4. Promotional Discount Strategies (Percentage with max cap, Fixed VND discount) & Factory.
5. Voucher Domain Entity Validation (min_order_value, expired, inactive, usage quota).
6. Loyalty Account progression and automatic tier advancement (Bronze, Silver, Gold, Platinum).
7. Rating & Review domain invariants (1-5 star constraints, target type validation).
8. Composite Notification Dispatcher multi-channel broadcasting (WebSocket, FCM, Email).
"""

import os
import sys
import unittest
from datetime import datetime, timedelta, timezone

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from services.common.contracts.enums import PaymentMethod, PaymentStatus
from services.common.contracts.events import PaymentCompletedEventPayload
from services.common.exceptions import (
    BusinessRuleViolationException,
    InsufficientBalanceException,
    InvalidStateTransitionException,
)

# Helper to load a microservice's modules cleanly
def load_service(service_name: str, module_names: list[str]):
    service_dir = os.path.join(ROOT_DIR, "services", service_name)
    # Purge any previously cached 'app' package so the new service resolves cleanly
    for k in list(sys.modules.keys()):
        if k == "app" or k.startswith("app."):
            sys.modules.pop(k, None)
    sys.path.insert(0, service_dir)
    modules = []
    for mod_name in module_names:
        mod = __import__(f"app.{mod_name}", fromlist=[mod_name])
        modules.append(mod)
    sys.path.remove(service_dir)
    for k in list(sys.modules.keys()):
        if k == "app" or k.startswith("app."):
            sys.modules.pop(k, None)
    return modules


payment_mods = load_service("payment-service", ["models", "payment_strategy", "service", "event_handlers"])
payment_models, payment_strategy, payment_service, payment_handlers = (
    payment_mods[0],
    payment_mods[1],
    payment_mods[2],
    payment_mods[3],
)

promo_mods = load_service("promo-service", ["models", "discount_strategy"])
promo_models, promo_strategy = promo_mods[0], promo_mods[1]

rating_mods = load_service("rating-service", ["models"])
rating_models = rating_mods[0]

notification_mods = load_service("notification-service", ["channels"])
notification_channels = notification_mods[0]


class TestIntegrationServices(unittest.IsolatedAsyncioTestCase):
    """Step 4 Test Gate: Payment, Promo, Rating and Notification services integration."""

    def test_01_payment_strategy_factory_and_adapters(self) -> None:
        """Verifies polymorphic strategy resolution and adapter instantiation."""
        factory = payment_strategy.PaymentStrategyFactory

        cash_strat = factory.get_strategy("cash")
        self.assertIsInstance(cash_strat, payment_strategy.CashPaymentStrategy)

        wallet_strat = factory.get_strategy("wallet")
        self.assertIsInstance(wallet_strat, payment_strategy.WalletPaymentStrategy)

        vnpay_strat = factory.get_strategy("vnpay")
        self.assertIsInstance(vnpay_strat, payment_strategy.VNPayPaymentAdapter)

        momo_strat = factory.get_strategy("momo")
        self.assertIsInstance(momo_strat, payment_strategy.MoMoPaymentAdapter)

        cc_strat = factory.get_strategy("credit_card")
        self.assertIsInstance(cc_strat, payment_strategy.CreditCardPaymentAdapter)

        with self.assertRaises(BusinessRuleViolationException):
            factory.get_strategy("unsupported_bitcoin_method")

    def test_02_wallet_deposit_debit_invariants(self) -> None:
        """Verifies encapsulated ledger invariants on Wallet domain entity."""
        wallet = payment_models.Wallet(
            id="wallet-test-01",
            user_id="user-ledger-1",
            balance=100_000.0,
            currency="VND",
        )

        # Deposit funds
        new_balance = wallet.deposit(50_000.0)
        self.assertEqual(new_balance, 150_000.0)
        self.assertEqual(wallet.balance, 150_000.0)

        # Debit funds
        new_balance = wallet.debit(70_000.0)
        self.assertEqual(new_balance, 80_000.0)

        # Invariant 1: Non-positive deposit is rejected
        with self.assertRaises(BusinessRuleViolationException):
            wallet.deposit(0)

        with self.assertRaises(BusinessRuleViolationException):
            wallet.deposit(-10_000)

        # Invariant 2: Non-positive debit is rejected
        with self.assertRaises(BusinessRuleViolationException):
            wallet.debit(-5000)

        # Invariant 3: Insufficient balance raises InsufficientBalanceException
        with self.assertRaises(InsufficientBalanceException) as ctx:
            wallet.debit(100_000.0)
        self.assertIn("Insufficient wallet balance", str(ctx.exception.message))

    def test_03_payment_transaction_lifecycle_and_contract_payload(self) -> None:
        """Verifies transaction state transitions and export to PaymentCompletedEventPayload."""
        tx = payment_models.PaymentTransaction(
            id="tx-lifecycle-99",
            user_id="user-42",
            reference_id="ride-777",
            reference_type=payment_models.ReferenceType.RIDE.value,
            transaction_type=payment_models.TransactionType.PAYMENT.value,
            payment_method=payment_models.PaymentMethod.WALLET.value,
            amount=85_000.0,
            status=payment_models.TransactionStatus.PENDING.value,
            description="Ride payment",
        )

        # Cannot refund a pending transaction
        with self.assertRaises(InvalidStateTransitionException):
            tx.mark_refunded()

        # Mark success
        tx.mark_success()
        self.assertEqual(tx.status, "success")

        # Export to strongly-typed Kafka event contract
        payload = tx.to_payment_completed_payload(invoice_number="INV-TX99")
        self.assertIsInstance(payload, PaymentCompletedEventPayload)
        self.assertEqual(payload.transaction_id, "tx-lifecycle-99")
        self.assertEqual(payload.invoice_number, "INV-TX99")
        self.assertEqual(payload.user_id, "user-42")
        self.assertEqual(payload.amount, 85_000.0)
        self.assertEqual(payload.status, PaymentStatus.SUCCESS)
        self.assertEqual(payload.payment_method, PaymentMethod.WALLET)

        # Transition to refunded
        tx.mark_refunded()
        self.assertEqual(tx.status, "refunded")

    def test_04_promo_discount_strategies_and_factory(self) -> None:
        """Verifies discount calculation with percentages, caps, and fixed amounts."""
        factory = promo_strategy.DiscountStrategyFactory

        pct_strat = factory.get_strategy("percentage")
        self.assertIsInstance(pct_strat, promo_strategy.PercentageDiscountStrategy)

        # 20% on 100,000 VND = 20,000 VND
        discount = pct_strat.compute_discount(order_amount=100_000.0, discount_value=20.0)
        self.assertEqual(discount, 20_000.0)

        # 20% on 500,000 VND with cap 50,000 VND = 50,000 VND (capped)
        discount_capped = pct_strat.compute_discount(
            order_amount=500_000.0, discount_value=20.0, max_discount=50_000.0
        )
        self.assertEqual(discount_capped, 50_000.0)

        # Fixed VND strategy
        fixed_strat = factory.get_strategy("fixed")
        self.assertIsInstance(fixed_strat, promo_strategy.FixedAmountDiscountStrategy)

        # Flat 30,000 VND on 100,000 VND order
        discount_fixed = fixed_strat.compute_discount(order_amount=100_000.0, discount_value=30_000.0)
        self.assertEqual(discount_fixed, 30_000.0)

        # Flat 150,000 VND on 80,000 VND order is capped at order amount
        discount_exceed = fixed_strat.compute_discount(order_amount=80_000.0, discount_value=150_000.0)
        self.assertEqual(discount_exceed, 80_000.0)

        with self.assertRaises(BusinessRuleViolationException):
            factory.get_strategy("invalid_discount_type")

    def test_05_voucher_applicability_and_consumption(self) -> None:
        """Verifies Voucher domain constraints (expiration, minimum spend, active status, usage limit)."""
        future_exp = datetime.now(timezone.utc) + timedelta(days=7)
        past_exp = datetime.now(timezone.utc) - timedelta(days=1)

        voucher = promo_models.Voucher(
            id="vouch-01",
            code="SUMMER20",
            title="Summer 20% off",
            discount_type="percentage",
            discount_value=20.0,
            min_order_value=100_000.0,
            max_discount=40_000.0,
            usage_limit=10,
            used_count=0,
            is_active=True,
            expires_at=future_exp,
        )

        # Spend 80,000 < min_order_value (100,000) raises exception
        with self.assertRaises(BusinessRuleViolationException):
            voucher.validate_applicable(order_amount=80_000.0)

        # Valid spend 150,000: discount is 20% * 150,000 = 30,000
        discount = voucher.calculate_discount(order_amount=150_000.0)
        self.assertEqual(discount, 30_000.0)

        # Valid consumption increments usage count
        voucher.consume(order_amount=150_000.0)
        self.assertEqual(voucher.used_count, 1)

        # Inactive voucher raises exception
        voucher.is_active = False
        with self.assertRaises(BusinessRuleViolationException):
            voucher.validate_applicable(order_amount=150_000.0)
        voucher.is_active = True

        # Expired voucher raises exception
        voucher.expires_at = past_exp
        with self.assertRaises(BusinessRuleViolationException):
            voucher.validate_applicable(order_amount=150_000.0)
        voucher.expires_at = future_exp

        # Quota exhausted raises exception
        voucher.used_count = 10
        with self.assertRaises(BusinessRuleViolationException):
            voucher.validate_applicable(order_amount=150_000.0)

    def test_06_loyalty_account_progression(self) -> None:
        """Verifies loyalty point accrual and automatic membership tier upgrading."""
        account = promo_models.LoyaltyAccount(
            id="loyalty-01",
            user_id="user-vip-1",
            points=0,
            tier=promo_models.LoyaltyTier.BRONZE.value,
        )
        self.assertEqual(account.tier, "bronze")

        # Earn 60 points from 600,000 VND spend -> silver (>= 50)
        earned = account.earn_points(600_000.0)
        self.assertEqual(earned, 60)
        self.assertEqual(account.points, 60)
        self.assertEqual(account.tier, "silver")

        # Earn 150 points from 1,500,000 VND spend -> total 210 -> gold (>= 200)
        account.earn_points(1_500_000.0)
        self.assertEqual(account.points, 210)
        self.assertEqual(account.tier, "gold")

        # Earn 300 points from 3,000,000 VND spend -> total 510 -> platinum (>= 500)
        account.earn_points(3_000_000.0)
        self.assertEqual(account.points, 510)
        self.assertEqual(account.tier, "platinum")

        # Redeem points
        with self.assertRaises(BusinessRuleViolationException):
            account.redeem_points(1000)  # Insufficient points

        account.redeem_points(350)
        self.assertEqual(account.points, 160)
        self.assertEqual(account.tier, "silver")

    def test_07_rating_service_invariants(self) -> None:
        """Verifies rating stars bounded between 1 and 5 and valid target type."""
        valid_review = rating_models.Review(
            id="rev-01",
            reviewer_id="user-01",
            target_id="driver-01",
            target_type="driver",
            reference_id="ride-123",
            stars=5,
            comment="Tuyệt vời!",
        )
        # Should not raise
        valid_review.validate_rating()

        # Invariant 1: Stars < 1 or > 5 rejected
        invalid_stars_zero = rating_models.Review(
            id="rev-02",
            reviewer_id="user-01",
            target_id="driver-01",
            target_type="driver",
            reference_id="ride-123",
            stars=0,
        )
        with self.assertRaises(BusinessRuleViolationException):
            invalid_stars_zero.validate_rating()

        invalid_stars_six = rating_models.Review(
            id="rev-03",
            reviewer_id="user-01",
            target_id="driver-01",
            target_type="driver",
            reference_id="ride-123",
            stars=6,
        )
        with self.assertRaises(BusinessRuleViolationException):
            invalid_stars_six.validate_rating()

        # Invariant 2: Invalid target_type rejected
        invalid_target = rating_models.Review(
            id="rev-04",
            reviewer_id="user-01",
            target_id="unknown-01",
            target_type="helicopter",
            reference_id="ride-123",
            stars=4,
        )
        with self.assertRaises(BusinessRuleViolationException):
            invalid_target.validate_rating()

    async def test_08_composite_notification_dispatcher(self) -> None:
        """Verifies polymorphic multi-channel dispatching via Composite Pattern."""
        dispatcher = notification_channels.CompositeNotificationDispatcher()

        class MockChannel(notification_channels.INotificationChannel):
            def __init__(self, name: str) -> None:
                self._name = name
                self.sent_messages = []

            @property
            def channel_name(self) -> str:
                return self._name

            async def send(self, recipient_id: str, title: str, body: str, metadata: dict) -> bool:
                self.sent_messages.append({"recipient": recipient_id, "title": title, "body": body})
                return True

        mock_email = MockChannel("email")
        mock_fcm = MockChannel("fcm")
        dispatcher.register_channel(mock_email)
        dispatcher.register_channel(mock_fcm)

        # Broadcast to all channels
        success = await dispatcher.send(
            recipient_id="user-push-1",
            title="Cuốc xe sắp tới",
            body="Tài xế đang cách bạn 200m.",
            metadata={"preferred_channel": "all"},
        )
        self.assertTrue(success)
        self.assertEqual(len(mock_email.sent_messages), 1)
        self.assertEqual(len(mock_fcm.sent_messages), 1)
        self.assertEqual(mock_email.sent_messages[0]["title"], "Cuốc xe sắp tới")

    async def test_09_food_payment_normalization_and_kafka_idempotency(self) -> None:
        """Verifies 'FOOD' referenceType normalizes to 'food_order' and Kafka completion skips double-charge."""
        from types import SimpleNamespace
        from services.common.messaging.interfaces import DomainEvent

        self.assertEqual(payment_service.PaymentApplicationService._normalize_reference_type("FOOD"), "food_order")
        self.assertEqual(payment_service.PaymentApplicationService._normalize_reference_type("food_order"), "food_order")
        self.assertEqual(payment_service.PaymentApplicationService._normalize_reference_type("RIDE"), "ride")

        saved_calls = []

        class _StubTxRepo:
            def __init__(self, _session) -> None:
                pass

            async def get_by_reference(self, ref_id: str, ref_type: str):
                if ref_id == "ord-123" and ref_type == "food_order":
                    return SimpleNamespace(status="success")
                return None

            async def save(self, entity):
                saved_calls.append(entity)
                return entity

        class _DummySessionCtx:
            async def __aenter__(self):
                return object()

            async def __aexit__(self, exc_type, exc, tb):
                return False

        orig_repo = payment_handlers.PaymentTransactionRepository
        payment_handlers.PaymentTransactionRepository = _StubTxRepo
        try:
            handler = payment_handlers.OrderCompletedPaymentHandler(
                session_factory=lambda: _DummySessionCtx(),
                event_publisher=None,
            )
            await handler.handle(
                DomainEvent(
                    topic="order.completed",
                    source_service="food-service",
                    payload={
                        "order_id": "ord-123",
                        "customer_id": "demo-customer-001",
                        "total_amount": 75000.0,
                        "payment_method": "wallet",
                    },
                )
            )
        finally:
            payment_handlers.PaymentTransactionRepository = orig_repo

        self.assertEqual(len(saved_calls), 0)

    async def test_10_rollback_payment_idempotency_and_cash_guard(self) -> None:
        """Verifies rollback_payment_by_reference refunds wallet once, emits payment.refunded, and skips cash."""
        wallet_entity = payment_models.Wallet(
            id="wal-rb-1",
            user_id="demo-customer-001",
            balance=420_000.0,
            currency="VND",
        )
        tx_store = [
            payment_models.PaymentTransaction(
                id="tx-wallet-ride-1",
                user_id="demo-customer-001",
                reference_id="ride-rb-001",
                reference_type=payment_models.ReferenceType.RIDE.value,
                transaction_type=payment_models.TransactionType.PAYMENT.value,
                payment_method=payment_models.PaymentMethod.WALLET.value,
                amount=80_000.0,
                status=payment_models.TransactionStatus.SUCCESS.value,
                description="Ride payment",
            ),
            payment_models.PaymentTransaction(
                id="tx-cash-ride-2",
                user_id="demo-customer-001",
                reference_id="ride-cash-002",
                reference_type=payment_models.ReferenceType.RIDE.value,
                transaction_type=payment_models.TransactionType.PAYMENT.value,
                payment_method=payment_models.PaymentMethod.CASH.value,
                amount=50_000.0,
                status=payment_models.TransactionStatus.SUCCESS.value,
                description="Cash ride payment",
            ),
        ]
        published_events = []

        class _StubTxRepo:
            async def get_payment_by_reference(self, ref_id: str, ref_type=None):
                for item in reversed(tx_store):
                    if item.reference_id == ref_id and item.transaction_type == "payment":
                        if not ref_type or item.reference_type == ref_type:
                            return item
                return None

            async def get_refund_by_reference(self, ref_id: str, ref_type=None):
                for item in reversed(tx_store):
                    if item.reference_id == ref_id and item.transaction_type == "refund":
                        if not ref_type or item.reference_type == ref_type:
                            return item
                return None

            async def atomic_mark_refunded(self, tx_id: str) -> bool:
                for item in tx_store:
                    if item.id == tx_id and item.transaction_type == "payment" and item.status == "success":
                        item.status = "refunded"
                        return True
                return False

            async def save(self, entity):
                if not getattr(entity, "id", None):
                    entity.id = f"tx-refund-{len(tx_store) + 1}"
                if entity not in tx_store:
                    tx_store.append(entity)
                return entity

        class _StubWalletRepo:
            async def get_or_create_wallet(self, user_id: str, initial_balance: float = 500_000.0):
                return wallet_entity

            async def atomic_deposit(self, user_id: str, amount: float):
                wallet_entity.deposit(amount)
                return wallet_entity

        class _StubPublisher:
            async def publish(self, event):
                published_events.append(event)

        service = payment_service.PaymentApplicationService(
            tx_repository=_StubTxRepo(),
            wallet_repository=_StubWalletRepo(),
            event_publisher=_StubPublisher(),
        )

        # 1. First rollback credits wallet back to 500,000 VND and emits payment.refunded
        res1 = await service.rollback_payment_by_reference(
            reference_id="ride-rb-001",
            reference_type="ride",
            reason="Khách hủy chuyến",
            expected_user_id="demo-customer-001",
        )
        self.assertTrue(res1["refunded"])
        self.assertFalse(res1["already_refunded"])
        self.assertEqual(res1["status"], "refunded")
        self.assertEqual(res1["refunded_amount"], 80_000.0)
        self.assertEqual(res1["wallet_balance"], 500_000.0)
        self.assertEqual(tx_store[0].status, "refunded")
        self.assertEqual(len(published_events), 1)
        self.assertEqual(published_events[0].topic, "payment.refunded")

        # 2. Second rollback is idempotent: no double credit, no extra event
        res2 = await service.rollback_payment_by_reference(
            reference_id="ride-rb-001",
            reference_type="ride",
            reason="Duplicate cancel webhook/event",
        )
        self.assertFalse(res2["refunded"])
        self.assertTrue(res2["already_refunded"])
        self.assertEqual(res2["status"], "already_refunded")
        self.assertEqual(res2["refunded_amount"], 0.0)
        self.assertEqual(wallet_entity.balance, 500_000.0)
        self.assertEqual(len(published_events), 1)

        # 3. Cash guard: cash transactions are never refunded into wallet
        res_cash = await service.rollback_payment_by_reference(
            reference_id="ride-cash-002",
            reference_type="ride",
            reason="Cancel cash ride",
        )
        self.assertFalse(res_cash["refunded"])
        self.assertEqual(res_cash["status"], "not_applicable")
        self.assertEqual(res_cash["refunded_amount"], 0.0)
        self.assertEqual(wallet_entity.balance, 500_000.0)

    async def test_11_kafka_cancel_event_handlers_trigger_refund(self) -> None:
        """Verifies RideCancelledRefundHandler and OrderCancelledRefundHandler execute rollback on Kafka cancel events."""
        from services.common.messaging.interfaces import DomainEvent

        rollback_calls = []

        class _DummySessionCtx:
            async def __aenter__(self):
                return object()

            async def __aexit__(self, exc_type, exc, tb):
                return False

        orig_tx_repo = payment_handlers.PaymentTransactionRepository
        orig_wal_repo = payment_handlers.WalletRepository
        orig_svc_cls = payment_handlers.PaymentApplicationService

        class _FakePaymentSvc:
            def __init__(self, tx_repository, wallet_repository, event_publisher=None) -> None:
                pass

            async def rollback_payment_by_reference(self, **kwargs):
                rollback_calls.append(kwargs)
                return {"status": "refunded", "refunded_amount": 65_000.0}

        payment_handlers.PaymentTransactionRepository = lambda _s: object()
        payment_handlers.WalletRepository = lambda _s: object()
        payment_handlers.PaymentApplicationService = _FakePaymentSvc
        try:
            ride_handler = payment_handlers.RideCancelledRefundHandler(
                session_factory=lambda: _DummySessionCtx(),
                event_publisher=None,
            )
            order_handler = payment_handlers.OrderCancelledRefundHandler(
                session_factory=lambda: _DummySessionCtx(),
                event_publisher=None,
            )
            self.assertEqual(ride_handler.subscribed_topic, "ride.cancelled")
            self.assertEqual(order_handler.subscribed_topic, "order.cancelled")

            await ride_handler.handle(
                DomainEvent(
                    topic="ride.cancelled",
                    source_service="ride-service",
                    payload={"ride_id": "ride-evt-1", "reason": "Customer cancelled"},
                )
            )
            await order_handler.handle(
                DomainEvent(
                    topic="order.cancelled",
                    source_service="food-service",
                    payload={"order_id": "ord-evt-1", "reason": "Customer cancelled food"},
                )
            )
        finally:
            payment_handlers.PaymentTransactionRepository = orig_tx_repo
            payment_handlers.WalletRepository = orig_wal_repo
            payment_handlers.PaymentApplicationService = orig_svc_cls

        self.assertEqual(len(rollback_calls), 2)
        self.assertEqual(rollback_calls[0]["reference_id"], "ride-evt-1")
        self.assertEqual(rollback_calls[0]["reference_type"], "ride")
        self.assertEqual(rollback_calls[1]["reference_id"], "ord-evt-1")
        self.assertEqual(rollback_calls[1]["reference_type"], "food_order")

    async def test_12_ride_and_food_cancel_trigger_sync_rollback_and_enrich_events(self) -> None:
        """Verifies RideApplicationService.cancel_ride & FoodApplicationService.cancel_order call payment /rollback."""
        from services.common.db.base import BaseORMModel

        def _safe_load(service_name: str, mod_names: list[str], table_names: list[str]):
            for tbl in table_names:
                existing = BaseORMModel.metadata.tables.get(tbl)
                if existing is not None:
                    BaseORMModel.metadata.remove(existing)
            return load_service(service_name, mod_names)

        ride_models, ride_svc_mod = _safe_load(
            "ride-service", ["models", "service"], ["rides", "ride_messages", "vehicle_pricing_configs"]
        )
        food_models, food_svc_mod = _safe_load(
            "food-service",
            ["models", "service"],
            ["restaurants", "menu_items", "food_orders", "food_delivery_pricing_configs"],
        )

        class _StubWs:
            async def broadcast_to_ride(self, ride_id, payload):
                return 0

            async def broadcast_to_order(self, order_id, payload):
                return 0

        class _StubEventBus:
            def __init__(self) -> None:
                self.events = []

            async def publish(self, event):
                self.events.append(event)

        class _StubPaymentClient:
            def __init__(self) -> None:
                self.calls = []

            async def request(self, method, path, json_body=None, params=None, headers=None, raise_on_error=False):
                self.calls.append({"method": method, "path": path, "json_body": json_body, "headers": headers})
                return {
                    "status": "refunded",
                    "refunded_amount": 45_000.0 if json_body["reference_type"] == "ride" else 75_000.0,
                    "wallet_balance": 500_000.0,
                    "refund_transaction_id": "tx-rfn-123",
                }

        ride_entity = ride_models.Ride(
            id="ride-cancel-sync-1",
            customer_id="demo-customer-001",
            pickup_address="Cho Ben Thanh",
            pickup_lat=10.77,
            pickup_lng=106.69,
            dropoff_address="Landmark 81",
            dropoff_lat=10.79,
            dropoff_lng=106.72,
            final_price=45_000.0,
            payment_method="wallet",
            status=ride_models.RideStatus.SEARCHING.value,
        )

        class _StubRideRepo:
            async def get_by_id_or_raise(self, ride_id: str):
                return ride_entity

            async def save(self, entity):
                return entity

        ride_bus = _StubEventBus()
        ride_pay_client = _StubPaymentClient()
        ride_svc = ride_svc_mod.RideApplicationService(
            repository=_StubRideRepo(),
            event_publisher=ride_bus,
            map_client=None,
            promo_client=None,
            ws_manager=_StubWs(),
            ai_assistant=None,
            payment_client=ride_pay_client,
        )
        cancelled_ride = await ride_svc.cancel_ride("ride-cancel-sync-1", "Đổi kế hoạch")
        self.assertEqual(cancelled_ride.status, "cancelled")
        self.assertEqual(cancelled_ride.refund_status, "refunded")
        self.assertEqual(cancelled_ride.refunded_amount, 45_000.0)
        self.assertEqual(cancelled_ride.wallet_balance, 500_000.0)
        self.assertEqual(ride_pay_client.calls[0]["path"], "/api/payments/rollback")
        self.assertEqual(ride_bus.events[0].topic, "ride.cancelled")
        self.assertEqual(ride_bus.events[0].payload["refund_status"], "refunded")
        self.assertEqual(ride_bus.events[0].payload["refunded_amount"], 45_000.0)

        order_entity = food_models.FoodOrder(
            id="ord-cancel-sync-1",
            customer_id="demo-customer-001",
            restaurant_id="rest-pho-thin-01",
            items_json="[]",
            subtotal=60_000.0,
            delivery_fee=15_000.0,
            discount_amount=0.0,
            total_amount=75_000.0,
            delivery_address="120 Nguyen Thi Minh Khai",
            delivery_lat=10.77,
            delivery_lng=106.69,
            payment_method="wallet",
            status=food_models.FoodOrderStatus.PENDING.value,
        )

        class _StubOrderRepo:
            async def get_by_id_or_raise(self, order_id: str):
                return order_entity

            async def save(self, entity):
                return entity

        food_bus = _StubEventBus()
        food_pay_client = _StubPaymentClient()
        food_svc = food_svc_mod.FoodApplicationService(
            order_repository=_StubOrderRepo(),
            restaurant_repository=None,
            menu_repository=None,
            cache_provider=None,
            cart_manager=None,
            event_publisher=food_bus,
            promo_client=None,
            ws_manager=_StubWs(),
            ai_recommender=None,
            payment_client=food_pay_client,
        )
        cancelled_order = await food_svc.cancel_order("ord-cancel-sync-1", "Đặt nhầm món", by_customer=True)
        self.assertEqual(cancelled_order.status, "cancelled")
        self.assertEqual(cancelled_order.refund_status, "refunded")
        self.assertEqual(cancelled_order.refunded_amount, 75_000.0)
        self.assertEqual(cancelled_order.wallet_balance, 500_000.0)
        self.assertEqual(food_pay_client.calls[0]["path"], "/api/payments/rollback")
        self.assertEqual(food_bus.events[0].topic, "order.cancelled")
        self.assertEqual(food_bus.events[0].payload["refund_status"], "refunded")
        self.assertEqual(food_bus.events[0].payload["refunded_amount"], 75_000.0)

    async def test_13_escrow_hold_to_refund_and_payout_split(self) -> None:
        """Verifies full escrow lifecycle: HOLD -> REFUND (on cancel) and HOLD -> SETTLED 90/90/10 food & 80/20 ride."""
        pay_schemas = load_service("payment-service", ["schemas"])[0]
        wallets = {
            "cust-escrow": payment_models.Wallet(
                id="wal-c1", user_id="cust-escrow", balance=500_000.0, holding_balance=0.0, currency="VND"
            ),
            "rest-owner-1": payment_models.Wallet(
                id="wal-r1", user_id="rest-owner-1", balance=0.0, holding_balance=0.0, currency="VND"
            ),
            "drv-1": payment_models.Wallet(
                id="wal-d1", user_id="drv-1", balance=0.0, holding_balance=0.0, currency="VND"
            ),
            "platform-treasury": payment_models.Wallet(
                id="wal-p1", user_id="platform-treasury", balance=0.0, holding_balance=0.0, currency="VND"
            ),
        }
        tx_store = []
        published_events = []

        class _StubTxRepo:
            async def get_payment_by_reference(self, ref_id: str, ref_type=None):
                for item in reversed(tx_store):
                    if item.reference_id == ref_id and item.transaction_type in ("hold", "payment"):
                        if not ref_type or item.reference_type == ref_type:
                            return item
                return None

            async def get_refund_by_reference(self, ref_id: str, ref_type=None):
                for item in reversed(tx_store):
                    if item.reference_id == ref_id and item.transaction_type == "refund":
                        if not ref_type or item.reference_type == ref_type:
                            return item
                return None

            async def atomic_mark_refunded(self, tx_id: str) -> bool:
                for item in tx_store:
                    if item.id == tx_id and item.transaction_type in ("hold", "payment") and item.status in ("held", "success"):
                        item.status = "refunded"
                        return True
                return False

            async def atomic_mark_settled(self, tx_id: str) -> bool:
                for item in tx_store:
                    if item.id == tx_id and item.transaction_type in ("hold", "payment") and item.status in ("held", "success"):
                        item.status = "settled"
                        return True
                return False

            async def save(self, entity):
                if not getattr(entity, "id", None):
                    entity.id = f"tx-esc-{len(tx_store) + 1}"
                if entity not in tx_store:
                    tx_store.append(entity)
                return entity

        class _StubWalletRepo:
            async def get_or_create_wallet(self, user_id: str, initial_balance: float = 500_000.0):
                if user_id not in wallets:
                    wallets[user_id] = payment_models.Wallet(
                        id=f"wal-{user_id}", user_id=user_id, balance=initial_balance, holding_balance=0.0, currency="VND"
                    )
                return wallets[user_id]

            async def atomic_hold(self, user_id: str, amount: float):
                w = await self.get_or_create_wallet(user_id)
                w.hold(amount)
                return w

            async def atomic_refund_hold(self, user_id: str, amount: float):
                w = await self.get_or_create_wallet(user_id)
                w.refund_hold(amount)
                return w

            async def atomic_release_hold(self, user_id: str, amount: float):
                w = await self.get_or_create_wallet(user_id)
                w.release_hold(amount)
                return w

            async def atomic_deposit(self, user_id: str, amount: float, default_balance: float = 500_000.0):
                w = await self.get_or_create_wallet(user_id, initial_balance=default_balance)
                w.deposit(amount)
                return w

        class _StubPublisher:
            async def publish(self, event):
                published_events.append(event)

        svc = payment_service.PaymentApplicationService(
            tx_repository=_StubTxRepo(),
            wallet_repository=_StubWalletRepo(),
            event_publisher=_StubPublisher(),
        )

        # 1. Food order: hold 120,000 (subtotal=100k, delivery_fee=20k) -> balance=380k, holding=120k
        hold_food_tx = await svc.process_payment(
            pay_schemas.ProcessPaymentRequest(
                user_id="cust-escrow",
                reference_id="ord-esc-1",
                reference_type="food_order",
                payment_method="wallet",
                amount=120_000.0,
                hold_funds=True,
                restaurant_id="rest-pho-thin-01",
                restaurant_name="Phở Thìn",
                restaurant_owner_id="rest-owner-1",
                driver_id="drv-1",
            )
        )
        self.assertEqual(hold_food_tx.status, "held")
        self.assertEqual(wallets["cust-escrow"].balance, 380_000.0)
        self.assertEqual(wallets["cust-escrow"].holding_balance, 120_000.0)
        self.assertEqual(wallets["rest-owner-1"].balance, 0.0)
        self.assertEqual(wallets["drv-1"].balance, 0.0)
        self.assertEqual(published_events[-1].topic, "payment.held")

        # 2. Complete Food Order -> release holding (0) & split 90% subtotal (90k), 90% delivery (18k), 10% platform (12k)
        settle_food = await svc.release_and_settle_payment(
            pay_schemas.ReleasePaymentRequest(
                reference_id="ord-esc-1",
                reference_type="food_order",
                driver_id="drv-1",
                restaurant_id="rest-pho-thin-01",
                restaurant_name="Phở Thìn",
                restaurant_owner_id="rest-owner-1",
                subtotal=100_000.0,
                delivery_fee=20_000.0,
                total_amount=120_000.0,
            )
        )
        self.assertTrue(settle_food["settled"])
        self.assertEqual(settle_food["merchant_amount"], 90_000.0)
        self.assertEqual(settle_food["driver_amount"], 18_000.0)
        self.assertEqual(settle_food["platform_fee"], 12_000.0)
        self.assertEqual(wallets["cust-escrow"].holding_balance, 0.0)
        self.assertEqual(wallets["rest-owner-1"].balance, 90_000.0)
        self.assertEqual(wallets["drv-1"].balance, 18_000.0)
        self.assertEqual(wallets["platform-treasury"].balance, 12_000.0)

        # Idempotent double-release returns already_settled without double-crediting
        settle_dup = await svc.release_and_settle_payment(
            pay_schemas.ReleasePaymentRequest(reference_id="ord-esc-1", reference_type="food_order")
        )
        self.assertFalse(settle_dup["settled"])
        self.assertTrue(settle_dup["already_settled"])
        self.assertEqual(wallets["rest-owner-1"].balance, 90_000.0)

        # 3. Ride held -> cancelled -> refunded back from holding_balance to available balance
        hold_ride_tx = await svc.process_payment(
            pay_schemas.ProcessPaymentRequest(
                user_id="cust-escrow",
                reference_id="ride-esc-cancel",
                reference_type="ride",
                payment_method="wallet",
                amount=50_000.0,
                hold_funds=True,
                driver_id="drv-1",
            )
        )
        self.assertEqual(hold_ride_tx.status, "held")
        self.assertEqual(wallets["cust-escrow"].balance, 330_000.0)
        self.assertEqual(wallets["cust-escrow"].holding_balance, 50_000.0)

        refund_ride = await svc.rollback_payment_by_reference(
            reference_id="ride-esc-cancel",
            reference_type="ride",
            reason="Khách hủy trước khi tài xế đón",
        )
        self.assertTrue(refund_ride["refunded"])
        self.assertEqual(wallets["cust-escrow"].balance, 380_000.0)
        self.assertEqual(wallets["cust-escrow"].holding_balance, 0.0)

        # 4. Ride held -> completed -> 80% driver (80k), 20% platform (20k)
        await svc.process_payment(
            pay_schemas.ProcessPaymentRequest(
                user_id="cust-escrow",
                reference_id="ride-esc-done",
                reference_type="ride",
                payment_method="wallet",
                amount=100_000.0,
                hold_funds=True,
                driver_id="drv-1",
            )
        )
        settle_ride = await svc.release_and_settle_payment(
            pay_schemas.ReleasePaymentRequest(
                reference_id="ride-esc-done",
                reference_type="ride",
                driver_id="drv-1",
                total_amount=100_000.0,
            )
        )
        self.assertEqual(settle_ride["driver_amount"], 80_000.0)
        self.assertEqual(settle_ride["platform_fee"], 20_000.0)
        self.assertEqual(wallets["drv-1"].balance, 98_000.0)
        self.assertEqual(wallets["platform-treasury"].balance, 32_000.0)

    def test_14_payment_rollback_and_release_require_admin_rbac(self) -> None:
        """Abuse Case: Customers cannot directly call /rollback or /release to self-refund active held funds."""
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from services.common.db.base import BaseORMModel
        from services.common.exceptions import register_exception_handlers
        from services.common.security.firebase_auth import FirebaseAuthVerifier

        for tbl in ("wallets", "payment_transactions"):
            existing = BaseORMModel.metadata.tables.get(tbl)
            if existing is not None:
                BaseORMModel.metadata.remove(existing)
        pay_routes = load_service("payment-service", ["models", "routes"])[1]

        class _DummyPaySvc:
            async def rollback_payment_by_reference(self, **kwargs):
                return {
                    "refunded": True,
                    "already_refunded": False,
                    "status": "refunded",
                    "reference_id": kwargs["reference_id"],
                    "reference_type": kwargs["reference_type"],
                    "refunded_amount": 50_000.0,
                    "message": "OK",
                }

            async def release_and_settle_payment(self, payload):
                return {
                    "settled": True,
                    "already_settled": False,
                    "status": "settled",
                    "reference_id": payload.reference_id,
                    "reference_type": payload.reference_type,
                    "total_amount": 50_000.0,
                    "merchant_amount": 0.0,
                    "driver_amount": 40_000.0,
                    "platform_fee": 10_000.0,
                    "message": "OK",
                }

        app = FastAPI()
        register_exception_handlers(app)
        app.include_router(pay_routes.router)
        app.dependency_overrides[pay_routes.get_payment_service] = lambda: _DummyPaySvc()

        verifier = FirebaseAuthVerifier()
        cust_token = verifier.create_signed_token(uid="cust-1", email="c@rideeat.vn", role="customer")
        admin_token = verifier.create_signed_token(uid="adm-1", email="a@rideeat.vn", role="admin")
        client = TestClient(app)

        # External customer is forbidden (403)
        self.assertEqual(
            client.post(
                "/api/payments/rollback",
                json={"reference_id": "ride-1", "reference_type": "ride"},
                headers={"Authorization": f"Bearer {cust_token}"},
            ).status_code,
            403,
        )
        self.assertEqual(
            client.post(
                "/api/payments/release",
                json={"reference_id": "ride-1", "reference_type": "ride"},
                headers={"Authorization": f"Bearer {cust_token}"},
            ).status_code,
            403,
        )

        # Admin / internal authenticated key succeeds (200)
        self.assertEqual(
            client.post(
                "/api/payments/rollback",
                json={"reference_id": "ride-1", "reference_type": "ride"},
                headers={"Authorization": f"Bearer {admin_token}"},
            ).status_code,
            200,
        )
        self.assertEqual(
            client.post(
                "/api/payments/release",
                json={"reference_id": "ride-1", "reference_type": "ride"},
                headers={"Authorization": f"Bearer {admin_token}"},
            ).status_code,
            200,
        )

    async def test_15_escrow_voucher_conservation_and_gateway_guard(self) -> None:
        """Verifies promo discounts never mint unbacked money and gateway HOLD cancel never inflates Wallet.balance."""
        pay_schemas = load_service("payment-service", ["schemas"])[0]
        wallets = {
            "cust-promo": payment_models.Wallet(
                id="wal-cp", user_id="cust-promo", balance=500_000.0, holding_balance=0.0, currency="VND"
            ),
            "rest-owner-p": payment_models.Wallet(
                id="wal-rp", user_id="rest-owner-p", balance=0.0, holding_balance=0.0, currency="VND"
            ),
            "drv-p": payment_models.Wallet(
                id="wal-dp", user_id="drv-p", balance=0.0, holding_balance=0.0, currency="VND"
            ),
            "platform-treasury": payment_models.Wallet(
                id="wal-pt", user_id="platform-treasury", balance=0.0, holding_balance=0.0, currency="VND"
            ),
        }
        tx_store = []

        class _StubTxRepo:
            async def get_payment_by_reference(self, ref_id: str, ref_type=None):
                for item in reversed(tx_store):
                    if item.reference_id == ref_id and item.transaction_type in ("hold", "payment"):
                        if not ref_type or item.reference_type == ref_type:
                            return item
                return None

            async def get_refund_by_reference(self, ref_id: str, ref_type=None):
                return None

            async def atomic_mark_refunded(self, tx_id: str) -> bool:
                for item in tx_store:
                    if item.id == tx_id and item.status in ("held", "success"):
                        item.status = "refunded"
                        return True
                return False

            async def atomic_mark_settled(self, tx_id: str) -> bool:
                for item in tx_store:
                    if item.id == tx_id and item.status in ("held", "success"):
                        item.status = "settled"
                        return True
                return False

            async def save(self, entity):
                if not getattr(entity, "id", None):
                    entity.id = f"tx-g-{len(tx_store) + 1}"
                if entity not in tx_store:
                    tx_store.append(entity)
                return entity

        class _StubWalletRepo:
            async def get_or_create_wallet(self, user_id: str, initial_balance: float = 500_000.0):
                if user_id not in wallets:
                    wallets[user_id] = payment_models.Wallet(
                        id=f"wal-{user_id}", user_id=user_id, balance=initial_balance, holding_balance=0.0, currency="VND"
                    )
                return wallets[user_id]

            async def atomic_hold(self, user_id: str, amount: float):
                w = await self.get_or_create_wallet(user_id)
                w.hold(amount)
                return w

            async def atomic_refund_hold(self, user_id: str, amount: float):
                w = await self.get_or_create_wallet(user_id)
                w.refund_hold(amount)
                return w

            async def atomic_release_hold(self, user_id: str, amount: float):
                w = await self.get_or_create_wallet(user_id)
                w.release_hold(amount)
                return w

            async def atomic_deposit(self, user_id: str, amount: float, default_balance: float = 500_000.0):
                w = await self.get_or_create_wallet(user_id, initial_balance=default_balance)
                w.deposit(amount)
                return w

        svc = payment_service.PaymentApplicationService(
            tx_repository=_StubTxRepo(),
            wallet_repository=_StubWalletRepo(),
            event_publisher=None,
        )

        # 1. Voucher discount makes paid total (70k) < 90% food (90k) + 90% ship (18k) with empty treasury:
        # disbursement MUST remain conserved (<= 70k total paid), never creating unbacked funds
        await svc.process_payment(
            pay_schemas.ProcessPaymentRequest(
                user_id="cust-promo",
                reference_id="ord-promo-1",
                reference_type="food_order",
                method="WALLET",
                amount=70_000.0,
                hold_funds=True,
                restaurant_id="rest-1",
                restaurant_owner_id="rest-owner-p",
                driver_id="drv-p",
            )
        )
        settled = await svc.release_and_settle_payment(
            pay_schemas.ReleasePaymentRequest(
                reference_id="ord-promo-1",
                reference_type="food_order",
                total_amount=70_000.0,
                subtotal=100_000.0,
                delivery_fee=20_000.0,
                restaurant_id="rest-1",
                restaurant_owner_id="rest-owner-p",
                driver_id="drv-p",
            )
        )
        self.assertTrue(settled["settled"])
        self.assertEqual(
            settled["merchant_amount"] + settled["driver_amount"] + settled["platform_fee"],
            70_000.0,
        )
        self.assertEqual(wallets["cust-promo"].holding_balance, 0.0)

        # 2. External gateway (MoMo) HOLD cancelled -> Wallet.balance MUST NOT increase (anti-minting guard)
        await svc.process_payment(
            pay_schemas.ProcessPaymentRequest(
                user_id="cust-promo",
                reference_id="ride-momo-exploit",
                reference_type="ride",
                method="MOMO",
                amount=2_000_000.0,
                hold_funds=True,
            )
        )
        bal_before = wallets["cust-promo"].balance
        rb = await svc.rollback_payment_by_reference(
            reference_id="ride-momo-exploit",
            reference_type="ride",
            reason="Cancel momo test",
        )
        self.assertTrue(rb["refunded"])
        self.assertEqual(wallets["cust-promo"].balance, bal_before)


if __name__ == "__main__":
    unittest.main()
