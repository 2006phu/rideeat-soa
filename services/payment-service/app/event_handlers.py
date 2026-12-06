"""Kafka Domain Event Handlers for Payment Service (Observer Pattern & Polymorphism)."""

import logging
from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession

from services.common.exceptions import InsufficientBalanceException
from services.common.messaging.interfaces import DomainEvent, IEventHandler, IEventPublisher
from app.models import PaymentMethod, ReferenceType, TransactionStatus
from app.repositories import PaymentTransactionRepository, WalletRepository
from app.schemas import ProcessPaymentRequest, ReleasePaymentRequest
from app.service import PaymentApplicationService

logger = logging.getLogger(__name__)


class BasePaymentEventHandler(IEventHandler):
    """Base event handler encapsulating DB session lifecycle for async payment settlement."""

    def __init__(
        self,
        session_factory: async_sessionmaker[AsyncSession],
        event_publisher: IEventPublisher,
    ) -> None:
        self._session_factory = session_factory
        self._event_publisher = event_publisher


class RideCompletedPaymentHandler(BasePaymentEventHandler):
    """Subscribes to 'ride.completed' and automatically settles ride fare payment."""

    @property
    def subscribed_topic(self) -> str:
        return "ride.completed"

    async def handle(self, event: DomainEvent) -> None:
        payload = event.payload or {}
        ride_id = str(payload.get("ride_id") or payload.get("id") or "").strip()
        user_id = str(
            payload.get("customer_id")
            or payload.get("passenger_id")
            or payload.get("user_id")
            or ""
        ).strip()
        amount = float(
            payload.get("final_price")
            or payload.get("fare")
            or payload.get("total_fare")
            or payload.get("amount")
            or 0.0
        )
        payment_method = str(payload.get("payment_method") or PaymentMethod.WALLET.value)

        if not ride_id or not user_id or amount <= 0:
            logger.warning(f"[RideCompletedPaymentHandler] Skipping incomplete ride event: {payload}")
            return

        async with self._session_factory() as session:
            tx_repo = PaymentTransactionRepository(session)
            existing = (
                await tx_repo.get_payment_by_reference(ride_id, ReferenceType.RIDE.value)
                if hasattr(tx_repo, "get_payment_by_reference")
                else await tx_repo.get_by_reference(ride_id, ReferenceType.RIDE.value)
            )
            wallet_repo = WalletRepository(session)
            service = PaymentApplicationService(
                tx_repository=tx_repo,
                wallet_repository=wallet_repo,
                event_publisher=self._event_publisher,
            )
            if existing is not None:
                if existing.status == TransactionStatus.HELD.value:
                    await service.release_and_settle_payment(
                        ReleasePaymentRequest(
                            reference_id=ride_id,
                            reference_type=ReferenceType.RIDE.value,
                            driver_id=payload.get("driver_id"),
                            total_amount=amount,
                        )
                    )
                    return
                if existing.status in (TransactionStatus.SETTLED.value, TransactionStatus.SUCCESS.value):
                    logger.info(f"[RideCompletedPaymentHandler] Payment already settled for ride={ride_id}")
                    return

            try:
                await service.process_payment(
                    ProcessPaymentRequest(
                        user_id=user_id,
                        reference_id=ride_id,
                        reference_type=ReferenceType.RIDE.value,
                        payment_method=payment_method,
                        amount=amount,
                        hold_funds=False,
                        driver_id=payload.get("driver_id"),
                        description=f"Auto-settlement for completed ride #{ride_id}",
                    )
                )
            except InsufficientBalanceException as exc:
                logger.warning(
                    f"[RideCompletedPaymentHandler] Insufficient wallet balance for ride={ride_id} ({exc}); falling back to cash settlement."
                )
                await service.process_payment(
                    ProcessPaymentRequest(
                        user_id=user_id,
                        reference_id=ride_id,
                        reference_type=ReferenceType.RIDE.value,
                        payment_method=PaymentMethod.CASH.value,
                        amount=amount,
                        hold_funds=False,
                        driver_id=payload.get("driver_id"),
                        description=f"Fallback cash settlement for completed ride #{ride_id}",
                    )
                )


class OrderCompletedPaymentHandler(BasePaymentEventHandler):
    """Subscribes to 'order.completed' and automatically settles food order payment."""

    @property
    def subscribed_topic(self) -> str:
        return "order.completed"

    async def handle(self, event: DomainEvent) -> None:
        payload = event.payload or {}
        order_id = str(payload.get("order_id") or payload.get("id") or "").strip()
        user_id = str(payload.get("customer_id") or payload.get("user_id") or "").strip()
        amount = float(
            payload.get("final_amount")
            or payload.get("total_amount")
            or payload.get("amount")
            or 0.0
        )
        payment_method = str(payload.get("payment_method") or PaymentMethod.WALLET.value)

        if not order_id or not user_id or amount <= 0:
            logger.warning(f"[OrderCompletedPaymentHandler] Skipping incomplete order event: {payload}")
            return

        async with self._session_factory() as session:
            tx_repo = PaymentTransactionRepository(session)
            lookup_fn = (
                tx_repo.get_payment_by_reference
                if hasattr(tx_repo, "get_payment_by_reference")
                else tx_repo.get_by_reference
            )
            existing = await lookup_fn(order_id, ReferenceType.FOOD_ORDER.value)
            if existing is None:
                existing = await lookup_fn(order_id, "food")

            wallet_repo = WalletRepository(session)
            service = PaymentApplicationService(
                tx_repository=tx_repo,
                wallet_repository=wallet_repo,
                event_publisher=self._event_publisher,
            )
            if existing is not None:
                if existing.status == TransactionStatus.HELD.value:
                    await service.release_and_settle_payment(
                        ReleasePaymentRequest(
                            reference_id=order_id,
                            reference_type=ReferenceType.FOOD_ORDER.value,
                            driver_id=payload.get("driver_id"),
                            restaurant_id=payload.get("restaurant_id"),
                            restaurant_name=payload.get("restaurant_name"),
                            restaurant_owner_id=payload.get("restaurant_owner_id"),
                            subtotal=payload.get("subtotal"),
                            delivery_fee=payload.get("delivery_fee"),
                            total_amount=amount,
                        )
                    )
                    return
                if existing.status in (TransactionStatus.SETTLED.value, TransactionStatus.SUCCESS.value):
                    logger.info(f"[OrderCompletedPaymentHandler] Payment already settled for order={order_id}")
                    return

            try:
                await service.process_payment(
                    ProcessPaymentRequest(
                        user_id=user_id,
                        reference_id=order_id,
                        reference_type=ReferenceType.FOOD_ORDER.value,
                        payment_method=payment_method,
                        amount=amount,
                        hold_funds=False,
                        restaurant_id=payload.get("restaurant_id"),
                        restaurant_name=payload.get("restaurant_name"),
                        restaurant_owner_id=payload.get("restaurant_owner_id"),
                        driver_id=payload.get("driver_id"),
                        description=f"Auto-settlement for completed food order #{order_id}",
                    )
                )
            except InsufficientBalanceException as exc:
                logger.warning(
                    f"[OrderCompletedPaymentHandler] Insufficient wallet balance for order={order_id} ({exc}); falling back to cash settlement."
                )
                await service.process_payment(
                    ProcessPaymentRequest(
                        user_id=user_id,
                        reference_id=order_id,
                        reference_type=ReferenceType.FOOD_ORDER.value,
                        payment_method=PaymentMethod.CASH.value,
                        amount=amount,
                        hold_funds=False,
                        description=f"Fallback cash settlement for completed food order #{order_id}",
                    )
                )


class RideCancelledRefundHandler(BasePaymentEventHandler):
    """Subscribes to 'ride.cancelled' and idempotently refunds settled ride payments."""

    @property
    def subscribed_topic(self) -> str:
        return "ride.cancelled"

    async def handle(self, event: DomainEvent) -> None:
        payload = event.payload or {}
        ride_id = str(payload.get("ride_id") or payload.get("id") or "").strip()
        if not ride_id:
            logger.warning(f"[RideCancelledRefundHandler] Skipping incomplete ride.cancelled event: {payload}")
            return
        reason = str(payload.get("reason") or "Cancelled by user").strip()
        async with self._session_factory() as session:
            service = PaymentApplicationService(
                tx_repository=PaymentTransactionRepository(session),
                wallet_repository=WalletRepository(session),
                event_publisher=self._event_publisher,
            )
            res = await service.rollback_payment_by_reference(
                reference_id=ride_id,
                reference_type=ReferenceType.RIDE.value,
                reason=f"Hoàn tiền hủy chuyến xe #{ride_id[:8].upper()}: {reason}",
            )
            logger.info(
                f"[RideCancelledRefundHandler] ride={ride_id} status={res.get('status')} refunded_amount={res.get('refunded_amount')}"
            )


class OrderCancelledRefundHandler(BasePaymentEventHandler):
    """Subscribes to 'order.cancelled' and idempotently refunds settled food order payments."""

    @property
    def subscribed_topic(self) -> str:
        return "order.cancelled"

    async def handle(self, event: DomainEvent) -> None:
        payload = event.payload or {}
        order_id = str(payload.get("order_id") or payload.get("id") or "").strip()
        if not order_id:
            logger.warning(f"[OrderCancelledRefundHandler] Skipping incomplete order.cancelled event: {payload}")
            return
        reason = str(payload.get("reason") or "Cancelled by customer").strip()
        async with self._session_factory() as session:
            service = PaymentApplicationService(
                tx_repository=PaymentTransactionRepository(session),
                wallet_repository=WalletRepository(session),
                event_publisher=self._event_publisher,
            )
            res = await service.rollback_payment_by_reference(
                reference_id=order_id,
                reference_type=ReferenceType.FOOD_ORDER.value,
                reason=f"Hoàn tiền hủy đơn #{order_id[:8].upper()}: {reason}",
            )
            logger.info(
                f"[OrderCancelledRefundHandler] order={order_id} status={res.get('status')} refunded_amount={res.get('refunded_amount')}"
            )
